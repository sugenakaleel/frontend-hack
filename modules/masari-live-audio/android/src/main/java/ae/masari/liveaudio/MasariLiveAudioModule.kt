package ae.masari.liveaudio

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.AutomaticGainControl
import android.media.audiofx.NoiseSuppressor
import android.os.Build
import android.util.Base64
import androidx.core.content.ContextCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.min
import kotlin.math.sqrt

class MasariLiveAudioModule : Module() {
  private val isRunning = AtomicBoolean(false)
  private val isMuted = AtomicBoolean(false)
  private val isSpeakerMuted = AtomicBoolean(false)
  private val isPlayingNow = AtomicBoolean(false)

  private var audioRecord: AudioRecord? = null
  private var audioTrack: AudioTrack? = null
  private var echoCanceler: AcousticEchoCanceler? = null
  private var noiseSuppressor: NoiseSuppressor? = null
  private var gainControl: AutomaticGainControl? = null

  private var recordThread: Thread? = null
  private var playbackThread: Thread? = null
  private val playbackQueue = LinkedBlockingQueue<ByteArray>(512)

  private var previousAudioMode: Int = AudioManager.MODE_NORMAL
  private var previousSpeakerphone: Boolean = false

  override fun definition() = ModuleDefinition {
    Name("MasariLiveAudio")

    Events("onMicPcmChunk", "onPlaybackState", "onAudioError")

    AsyncFunction("startDuplexSessionAsync") { promise: Promise ->
      try {
        startSessionInternal()
        promise.resolve(true)
      } catch (t: Throwable) {
        stopSessionInternal()
        promise.reject("AUDIO_SESSION_START_FAILED", t.message ?: "Unable to start duplex voice audio.", t)
      }
    }

    AsyncFunction("stopDuplexSessionAsync") { promise: Promise ->
      stopSessionInternal()
      promise.resolve(true)
    }

    Function("setMuted") { muted: Boolean ->
      isMuted.set(muted)
      true
    }

    Function("setSpeakerMuted") { muted: Boolean ->
      isSpeakerMuted.set(muted)
      try {
        audioTrack?.setVolume(if (muted) 0f else 1f)
      } catch (_: Throwable) {
      }
      if (muted) {
        playbackQueue.clear()
        if (isPlayingNow.getAndSet(false)) {
          sendEvent("onPlaybackState", mapOf("isPlaying" to false, "rmsLevel" to 0.0))
        }
      }
      true
    }

    Function("flushPlayback") {
      playbackQueue.clear()
      try {
        audioTrack?.pause()
        audioTrack?.flush()
        audioTrack?.play()
      } catch (_: Throwable) {
      }
      if (isPlayingNow.getAndSet(false)) {
        sendEvent("onPlaybackState", mapOf("isPlaying" to false, "rmsLevel" to 0.0))
      }
      true
    }

    Function("enqueuePcmPlayback") { base64Pcm: String, sampleRate: Int ->
      if (!isRunning.get() || base64Pcm.isEmpty()) {
        return@Function false
      }
      try {
        val decoded = Base64.decode(base64Pcm, Base64.DEFAULT)
        if (decoded.isEmpty() || decoded.size % 2 != 0) {
          return@Function false
        }
        val targetBytes = if (sampleRate == PLAYBACK_SAMPLE_RATE || sampleRate <= 0) {
          decoded
        } else {
          resamplePcm16Mono(decoded, sampleRate, PLAYBACK_SAMPLE_RATE)
        }
        if (!playbackQueue.offer(targetBytes)) {
          playbackQueue.poll()
          playbackQueue.offer(targetBytes)
        }
        true
      } catch (_: Throwable) {
        false
      }
    }

    AsyncFunction("applyRtlAndReloadAsync") { isRtl: Boolean, promise: Promise ->
      val ctx = appContext.reactContext
      if (ctx == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      try {
        stopSessionInternal()
        val prefs = ctx.getSharedPreferences(
          "com.facebook.react.modules.i18nmanager.I18nUtil",
          Context.MODE_PRIVATE
        )
        prefs.edit()
          .putBoolean("RCTI18nUtil_allowRTL", true)
          .putBoolean("RCTI18nUtil_forceRTL", isRtl)
          .putBoolean("RCTI18nUtil_makeRTLFlipLeftAndRightStyles", true)
          .commit()

        val launchIntent = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
        if (launchIntent == null) {
          promise.resolve(false)
          return@AsyncFunction
        }
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        promise.resolve(true)
        Handler(Looper.getMainLooper()).postDelayed({
          try {
            ctx.startActivity(launchIntent)
            Runtime.getRuntime().exit(0)
          } catch (_: Throwable) {
          }
        }, 65L)
      } catch (_: Throwable) {
        promise.resolve(false)
      }
    }

    OnDestroy {
      stopSessionInternal()
    }
  }

  @Synchronized
  private fun startSessionInternal() {
    if (isRunning.get()) {
      return
    }
    val ctx = appContext.reactContext
      ?: throw IllegalStateException("React context is not available.")

    val perm = ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO)
    if (perm != PackageManager.PERMISSION_GRANTED) {
      throw SecurityException("Microphone permission (RECORD_AUDIO) has not been granted.")
    }

    val audioManager = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    previousAudioMode = audioManager.mode
    @Suppress("DEPRECATION")
    previousSpeakerphone = audioManager.isSpeakerphoneOn

    audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
    setSpeakerphoneEnabled(audioManager, true)

    val minRecBuf = AudioRecord.getMinBufferSize(
      CAPTURE_SAMPLE_RATE,
      AudioFormat.CHANNEL_IN_MONO,
      AudioFormat.ENCODING_PCM_16BIT
    )
    if (minRecBuf <= 0) {
      throw IllegalStateException("Device does not support 16kHz PCM16 microphone capture.")
    }

    val recBufSize = maxOf(minRecBuf * 2, CAPTURE_CHUNK_BYTES * 4)
    val recorder = AudioRecord(
      MediaRecorder.AudioSource.VOICE_COMMUNICATION,
      CAPTURE_SAMPLE_RATE,
      AudioFormat.CHANNEL_IN_MONO,
      AudioFormat.ENCODING_PCM_16BIT,
      recBufSize
    )
    if (recorder.state != AudioRecord.STATE_INITIALIZED) {
      recorder.release()
      throw IllegalStateException("AudioRecord failed to initialize.")
    }

    val sessionId = recorder.audioSessionId
    try {
      if (AcousticEchoCanceler.isAvailable()) {
        echoCanceler = AcousticEchoCanceler.create(sessionId)?.apply { enabled = true }
      }
      if (NoiseSuppressor.isAvailable()) {
        noiseSuppressor = NoiseSuppressor.create(sessionId)?.apply { enabled = true }
      }
      if (AutomaticGainControl.isAvailable()) {
        gainControl = AutomaticGainControl.create(sessionId)?.apply { enabled = true }
      }
    } catch (_: Throwable) {
    }

    val minPlayBuf = AudioTrack.getMinBufferSize(
      PLAYBACK_SAMPLE_RATE,
      AudioFormat.CHANNEL_OUT_MONO,
      AudioFormat.ENCODING_PCM_16BIT
    )
    val playBufSize = maxOf(minPlayBuf * 2, 19_200)
    val trackBuilder = AudioTrack.Builder()
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build()
      )
      .setAudioFormat(
        AudioFormat.Builder()
          .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
          .setSampleRate(PLAYBACK_SAMPLE_RATE)
          .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
          .build()
      )
      .setBufferSizeInBytes(playBufSize)
      .setTransferMode(AudioTrack.MODE_STREAM)

    if (sessionId != AudioManager.AUDIO_SESSION_ID_GENERATE) {
      trackBuilder.setSessionId(sessionId)
    }

    val track = trackBuilder.build()
    if (track.state != AudioTrack.STATE_INITIALIZED) {
      recorder.release()
      track.release()
      throw IllegalStateException("AudioTrack failed to initialize.")
    }

    playbackQueue.clear()
    isMuted.set(false)
    isSpeakerMuted.set(false)
    isPlayingNow.set(false)
    try {
      track.setVolume(1f)
    } catch (_: Throwable) {
    }
    audioRecord = recorder
    audioTrack = track
    isRunning.set(true)

    recorder.startRecording()
    track.play()

    recordThread = Thread({ runCaptureLoop(recorder) }, "MasariLiveMicThread").apply {
      priority = Thread.MAX_PRIORITY
      start()
    }
    playbackThread = Thread({ runPlaybackLoop(track) }, "MasariLiveSpeakerThread").apply {
      priority = Thread.MAX_PRIORITY
      start()
    }
  }

  private fun runCaptureLoop(recorder: AudioRecord) {
    val buffer = ByteArray(CAPTURE_CHUNK_BYTES)
    while (isRunning.get()) {
      val read = try {
        recorder.read(buffer, 0, buffer.size)
      } catch (t: Throwable) {
        if (isRunning.get()) {
          sendEvent(
            "onAudioError",
            mapOf("code" to "mic_read_error", "message" to (t.message ?: "Microphone capture error."))
          )
        }
        break
      }
      if (read <= 0) {
        continue
      }
      if (isMuted.get()) {
        continue
      }
      val validLen = read - (read % 2)
      if (validLen <= 0) {
        continue
      }
      val slice = if (validLen == buffer.size) buffer else buffer.copyOfRange(0, validLen)
      val rms = computeNormalizedRms(slice)
      val encoded = Base64.encodeToString(slice, Base64.NO_WRAP)
      sendEvent(
        "onMicPcmChunk",
        mapOf(
          "data" to encoded,
          "sampleRate" to CAPTURE_SAMPLE_RATE,
          "rmsLevel" to rms
        )
      )
    }
  }

  private fun runPlaybackLoop(track: AudioTrack) {
    var idleCycles = 0
    while (isRunning.get()) {
      val chunk = try {
        playbackQueue.poll(60, TimeUnit.MILLISECONDS)
      } catch (_: InterruptedException) {
        break
      }
      if (chunk == null) {
        idleCycles += 1
        if (idleCycles >= 3 && isPlayingNow.getAndSet(false)) {
          sendEvent("onPlaybackState", mapOf("isPlaying" to false, "rmsLevel" to 0.0))
        }
        continue
      }
      idleCycles = 0
      val rms = computeNormalizedRms(chunk)
      isPlayingNow.set(true)
      sendEvent("onPlaybackState", mapOf("isPlaying" to true, "rmsLevel" to rms))

      var offset = 0
      while (offset < chunk.size && isRunning.get()) {
        val written = try {
          track.write(chunk, offset, chunk.size - offset)
        } catch (_: Throwable) {
          break
        }
        if (written <= 0) {
          break
        }
        offset += written
      }
    }
    if (isPlayingNow.getAndSet(false)) {
      sendEvent("onPlaybackState", mapOf("isPlaying" to false, "rmsLevel" to 0.0))
    }
  }

  @Synchronized
  private fun stopSessionInternal() {
    val wasRunning = isRunning.getAndSet(false)
    playbackQueue.clear()

    recordThread?.interrupt()
    playbackThread?.interrupt()
    recordThread = null
    playbackThread = null

    try {
      echoCanceler?.release()
    } catch (_: Throwable) {
    }
    echoCanceler = null

    try {
      noiseSuppressor?.release()
    } catch (_: Throwable) {
    }
    noiseSuppressor = null

    try {
      gainControl?.release()
    } catch (_: Throwable) {
    }
    gainControl = null

    try {
      audioRecord?.stop()
    } catch (_: Throwable) {
    }
    try {
      audioRecord?.release()
    } catch (_: Throwable) {
    }
    audioRecord = null

    try {
      audioTrack?.pause()
      audioTrack?.flush()
      audioTrack?.stop()
    } catch (_: Throwable) {
    }
    try {
      audioTrack?.release()
    } catch (_: Throwable) {
    }
    audioTrack = null

    if (wasRunning) {
      appContext.reactContext?.let { ctx ->
        try {
          val audioManager = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
          setSpeakerphoneEnabled(audioManager, previousSpeakerphone)
          audioManager.mode = previousAudioMode
        } catch (_: Throwable) {
        }
      }
    }
  }

  private fun setSpeakerphoneEnabled(audioManager: AudioManager, enabled: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      try {
        if (enabled) {
          val speaker = audioManager.availableCommunicationDevices.firstOrNull {
            it.type == android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
          }
          if (speaker != null) {
            audioManager.setCommunicationDevice(speaker)
            return
          }
        } else {
          audioManager.clearCommunicationDevice()
          return
        }
      } catch (_: Throwable) {
      }
    }
    @Suppress("DEPRECATION")
    audioManager.isSpeakerphoneOn = enabled
  }

  private fun computeNormalizedRms(pcmBytes: ByteArray): Double {
    val sampleCount = pcmBytes.size / 2
    if (sampleCount <= 0) return 0.0
    val bb = ByteBuffer.wrap(pcmBytes).order(ByteOrder.LITTLE_ENDIAN)
    var sumSquares = 0.0
    for (i in 0 until sampleCount) {
      val sample = bb.short.toDouble() / 32768.0
      sumSquares += sample * sample
    }
    val rms = sqrt(sumSquares / sampleCount)
    return min(1.0, rms * 3.2)
  }

  private fun resamplePcm16Mono(input: ByteArray, fromRate: Int, toRate: Int): ByteArray {
    val inSamples = input.size / 2
    if (inSamples <= 1 || fromRate == toRate) return input
    val inBuf = ByteBuffer.wrap(input).order(ByteOrder.LITTLE_ENDIAN)
    val src = ShortArray(inSamples) { inBuf.short }
    val outSamples = maxOf(1, ((inSamples.toLong() * toRate) / fromRate).toInt())
    val outBuf = ByteBuffer.allocate(outSamples * 2).order(ByteOrder.LITTLE_ENDIAN)
    val ratio = fromRate.toDouble() / toRate.toDouble()
    for (i in 0 until outSamples) {
      val pos = i * ratio
      val idx = pos.toInt().coerceIn(0, inSamples - 1)
      val nextIdx = (idx + 1).coerceAtMost(inSamples - 1)
      val frac = pos - idx
      val interp = (src[idx] * (1.0 - frac) + src[nextIdx] * frac).toInt().coerceIn(-32768, 32767)
      outBuf.putShort(interp.toShort())
    }
    return outBuf.array()
  }

  companion object {
    private const val CAPTURE_SAMPLE_RATE = 16_000
    private const val PLAYBACK_SAMPLE_RATE = 24_000
    private const val CAPTURE_CHUNK_BYTES = 3_200 // 100ms @ 16kHz 16-bit mono
  }
}
