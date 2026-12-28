import type { AudioErrorEvent, MicPcmChunkEvent, PlaybackStateEvent } from './index';

function channel<T>() {
  const listeners = new Set<(event: T) => void>();
  return { listen(fn: (event: T) => void) { listeners.add(fn); return { remove: () => listeners.delete(fn) }; },
    emit(event: T) { listeners.forEach(fn => fn(event)); } };
}
const mic = channel<MicPcmChunkEvent>(), speaker = channel<PlaybackStateEvent>(), errors = channel<AudioErrorEvent>();
let ctx: AudioContext | undefined, stream: MediaStream | undefined, worklet: AudioWorkletNode | undefined;
let epoch = 0, muted = false, quiet = false, next = 0;
const playing = new Set<AudioBufferSourceNode>();
function flush() {
  for (const node of playing) { node.onended = null; node.stop(); node.disconnect(); }
  playing.clear(); next = 0; speaker.emit({ isPlaying: false, rmsLevel: 0 }); return true;
}
async function stop() {
  ++epoch; flush();
  worklet?.port.close(); worklet?.disconnect(); worklet = undefined;
  stream?.getTracks().forEach(track => track.stop()); stream = undefined;
  const old = ctx; ctx = undefined;
  if (old && old.state !== 'closed') await old.close();
  return true;
}
export const MasariLiveAudio = {
  isAvailable: () => typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== 'undefined' && typeof AudioWorkletNode !== 'undefined',
  async startDuplexSessionAsync() {
    if (ctx) await stop();
    const id = ++epoch;
    const context = new AudioContext(); ctx = context; muted = quiet = false;
    try {
      const resumed = context.resume(); resumed.catch(() => undefined);
      const media = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false });
      if (id !== epoch) { media.getTracks().forEach(track => track.stop()); throw new Error('Call ended'); }
      stream = media;
      await context.audioWorklet.addModule('/masari-pcm.js');
      if (context.state !== 'running') throw new Error('Tap Start again to enable audio playback.');
      await resumed;
      if (id !== epoch) throw new Error('Call ended');
      const capture = new AudioWorkletNode(context, 'masari-pcm'); worklet = capture;
      context.createMediaStreamSource(media).connect(capture); capture.connect(context.destination);
      capture.port.onmessage = ({ data }: MessageEvent<Int16Array>) => {
        if (id !== epoch || muted) return;
        let power = 0; for (const n of data) power += (n / 32768) ** 2;
        mic.emit({ data: btoa(String.fromCharCode(...new Uint8Array(data.buffer))), sampleRate: 16000, rmsLevel: Math.sqrt(power / data.length) });
      };
      media.getAudioTracks()[0]?.addEventListener('ended', () => { if (id === epoch) { void stop(); errors.emit({ code: 'MIC_DISCONNECTED', message: 'Microphone disconnected.' }); } });
      return true;
    } catch (err) { if (id === epoch) await stop(); if ((err as Error).name === 'NotAllowedError') throw Object.assign(new Error('Allow microphone access to start a call.'), { code: 'MIC_PERMISSION_DENIED' }); throw err; }
  },
  stopDuplexSessionAsync: stop,
  setMuted(value: boolean) { muted = value; stream?.getAudioTracks().forEach(track => { track.enabled = !value; }); return !!ctx; },
  setSpeakerMuted(value: boolean) { quiet = value; if (value) flush(); return !!ctx; },
  flushPlayback: flush,
  enqueuePcmPlayback(encoded: string, rate = 24000) {
    if (!ctx || rate < 8000 || rate > 96000 || !encoded || encoded.length > 4000000) return false;
    if (quiet) return true;
    try {
      const raw = atob(encoded); if (raw.length % 2 || !raw.length) return false;
      const buffer = ctx.createBuffer(1, raw.length / 2, rate), samples = buffer.getChannelData(0);
      let power = 0; for (let i = 0; i < samples.length; i++) {
        const n = ((raw.charCodeAt(2*i) | raw.charCodeAt(2*i+1) << 8) << 16 >> 16) / 32768;
        samples[i] = n; power += n*n;
      }
      const node = ctx.createBufferSource(); node.buffer = buffer; node.connect(ctx.destination); playing.add(node);
      node.onended = () => { playing.delete(node); node.disconnect(); if (!playing.size) speaker.emit({ isPlaying: false, rmsLevel: 0 }); };
      const at = Math.max(ctx.currentTime, next); node.start(at); next = at + buffer.duration;
      speaker.emit({ isPlaying: true, rmsLevel: Math.sqrt(power / samples.length) }); return true;
    } catch { return false; }
  },
  onMicPcmChunk: mic.listen, onPlaybackState: speaker.listen, onAudioError: errors.listen,
  applyRtlAndReloadAsync: async () => false,
};
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { void stop(); });
