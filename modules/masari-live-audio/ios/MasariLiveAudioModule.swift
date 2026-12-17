import AVFoundation
import ExpoModulesCore

public final class MasariLiveAudioModule: Module {
  private let engine = AVAudioEngine()
  private let playerNode = AVAudioPlayerNode()
  private var isRunning = false
  private var isMuted = false
  private var isSpeakerMuted = false
  private var pendingBuffers = 0

  private let playbackFormat = AVAudioFormat(
    commonFormat: .pcmFormatInt16,
    sampleRate: 24_000,
    channels: 1,
    interleaved: true
  )!

  private let captureTargetFormat = AVAudioFormat(
    commonFormat: .pcmFormatInt16,
    sampleRate: 16_000,
    channels: 1,
    interleaved: true
  )!

  public func definition() -> ModuleDefinition {
    Name("MasariLiveAudio")

    Events("onMicPcmChunk", "onPlaybackState", "onAudioError")

    AsyncFunction("startDuplexSessionAsync") { (promise: Promise) in
      AVAudioSession.sharedInstance().requestRecordPermission { granted in
        guard granted else {
          promise.reject("MIC_PERMISSION_DENIED", "Microphone permission was denied.")
          return
        }
        do {
          try self.startEngine()
          promise.resolve(true)
        } catch {
          self.stopEngine()
          promise.reject("AUDIO_SESSION_START_FAILED", error.localizedDescription)
        }
      }
    }

    AsyncFunction("stopDuplexSessionAsync") { (promise: Promise) in
      self.stopEngine()
      promise.resolve(true)
    }

    Function("setMuted") { (muted: Bool) -> Bool in
      self.isMuted = muted
      return true
    }

    Function("setSpeakerMuted") { (muted: Bool) -> Bool in
      self.isSpeakerMuted = muted
      self.playerNode.volume = muted ? 0.0 : 1.0
      if muted && self.isRunning {
        self.playerNode.stop()
        self.playerNode.play()
        self.pendingBuffers = 0
        self.sendEvent("onPlaybackState", ["isPlaying": false, "rmsLevel": 0.0])
      }
      return true
    }

    Function("flushPlayback") { () -> Bool in
      if self.isRunning {
        self.playerNode.stop()
        self.playerNode.play()
      }
      self.pendingBuffers = 0
      self.sendEvent("onPlaybackState", ["isPlaying": false, "rmsLevel": 0.0])
      return true
    }

    Function("enqueuePcmPlayback") { (base64Pcm: String, _sampleRate: Int) -> Bool in
      guard self.isRunning, let rawData = Data(base64Encoded: base64Pcm), rawData.count >= 2 else {
        return false
      }
      let frameCount = AVAudioFrameCount(rawData.count / 2)
      guard let pcmBuffer = AVAudioPCMBuffer(pcmFormat: self.playbackFormat, frameCapacity: frameCount) else {
        return false
      }
      pcmBuffer.frameLength = frameCount
      rawData.withUnsafeBytes { ptr in
        if let base = ptr.baseAddress, let dst = pcmBuffer.int16ChannelData?[0] {
          memcpy(dst, base, Int(frameCount) * 2)
        }
      }
      let rms = Self.computeRms(rawData)
      self.pendingBuffers += 1
      self.sendEvent("onPlaybackState", ["isPlaying": true, "rmsLevel": rms])
      self.playerNode.scheduleBuffer(pcmBuffer) { [weak self] in
        guard let self = self else { return }
        self.pendingBuffers = max(0, self.pendingBuffers - 1)
        if self.pendingBuffers == 0 {
          self.sendEvent("onPlaybackState", ["isPlaying": false, "rmsLevel": 0.0])
        }
      }
      if !self.playerNode.isPlaying {
        self.playerNode.play()
      }
      return true
    }

    AsyncFunction("applyRtlAndReloadAsync") { (isRtl: Bool, promise: Promise) in
      self.stopEngine()
      let defaults = UserDefaults.standard
      defaults.set(true, forKey: "RCTI18nUtil_allowRTL")
      defaults.set(isRtl, forKey: "RCTI18nUtil_forceRTL")
      defaults.set(true, forKey: "RCTI18nUtil_makeRTLFlipLeftAndRightStyles")
      defaults.synchronize()
      promise.resolve(false)
    }
  }

  private func startEngine() throws {
    if isRunning { return }
    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetooth])
    try session.setActive(true)

    if !engine.attachedNodes.contains(playerNode) {
      engine.attach(playerNode)
      engine.connect(playerNode, to: engine.mainMixerNode, format: playbackFormat)
    }

    let inputNode = engine.inputNode
    let inputFormat = inputNode.outputFormat(forBus: 0)
    let converter = AVAudioConverter(from: inputFormat, to: captureTargetFormat)

    inputNode.removeTap(onBus: 0)
    inputNode.installTap(onBus: 0, bufferSize: 1600, format: inputFormat) { [weak self] buffer, _ in
      guard let self = self, self.isRunning, !self.isMuted, let converter = converter else { return }
      let ratio = 16_000.0 / inputFormat.sampleRate
      let capacity = AVAudioFrameCount(Double(buffer.frameLength) * ratio + 32)
      guard let outBuffer = AVAudioPCMBuffer(pcmFormat: self.captureTargetFormat, frameCapacity: capacity) else { return }

      var error: NSError?
      var consumed = false
      converter.convert(to: outBuffer, error: &error) { _, outStatus in
        if consumed {
          outStatus.pointee = .noDataNow
          return nil
        }
        consumed = true
        outStatus.pointee = .haveData
        return buffer
      }
      guard error == nil, outBuffer.frameLength > 0, let ch = outBuffer.int16ChannelData?[0] else { return }
      let byteCount = Int(outBuffer.frameLength) * 2
      let data = Data(bytes: ch, count: byteCount)
      let rms = Self.computeRms(data)
      self.sendEvent("onMicPcmChunk", [
        "data": data.base64EncodedString(),
        "sampleRate": 16_000,
        "rmsLevel": rms
      ])
    }

    isMuted = false
    isSpeakerMuted = false
    playerNode.volume = 1.0
    try engine.start()
    playerNode.play()
    isRunning = true
  }

  private func stopEngine() {
    guard isRunning else { return }
    isRunning = false
    engine.inputNode.removeTap(onBus: 0)
    playerNode.stop()
    engine.stop()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  private static func computeRms(_ data: Data) -> Double {
    let count = data.count / 2
    guard count > 0 else { return 0.0 }
    var sum = 0.0
    data.withUnsafeBytes { ptr in
      let samples = ptr.bindMemory(to: Int16.self)
      for i in 0..<count {
        let v = Double(samples[i]) / 32768.0
        sum += v * v
      }
    }
    return min(1.0, sqrt(sum / Double(count)) * 3.2)
  }
}
