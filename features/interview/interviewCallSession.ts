import type { LiveAudioEngineAdapter, MinimalWebSocketLike } from '../../services/geminiLiveCallClient.ts';

type Phase = 'idle' | 'permission' | 'connecting' | 'live' | 'paused' | 'denied' | 'unavailable' | 'error' | 'completed';
export interface CallState { phase: Phase; muted: boolean; speaking: boolean }
export const initialCallState: CallState = { phase: 'idle', muted: false, speaking: false };
interface Dependencies {
  audio: LiveAudioEngineAdapter;
  token: () => Promise<string | undefined>;
  connect: () => MinimalWebSocketLike;
  update: (state: CallState) => void;
  completed: () => void;
}

export function interviewCallUrl(base: string, sessionId: string) {
  const url = new URL(`${base.replace(/\/+$/, '')}/api/v1/interviews/${encodeURIComponent(sessionId)}/call`);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid API URL');
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

// A remount may race a permission dialog or a native stop from the previous call.
let audioTail = Promise.resolve();
function nativeOperation<T>(fn: () => Promise<T>) {
  const result = audioTail.then(fn);
  audioTail = result.then(() => undefined, () => undefined);
  return result;
}

export class InterviewCallSession {
  private deps: Dependencies;
  private state = initialCallState;
  private epoch = 0;
  private ownsAudio = false;
  private socket?: MinimalWebSocketLike;
  private timer?: ReturnType<typeof setTimeout>;
  private subs: { remove(): void }[] = [];
  constructor(deps: Dependencies) { this.deps = deps; }

  private patch(change: Partial<CallState>) {
    this.state = { ...this.state, ...change };
    this.deps.update(this.state);
  }

  private release(phase: Phase, sendEnd = false) {
    ++this.epoch;
    clearTimeout(this.timer);
    const ws = this.socket;
    this.socket = undefined;
    if (ws) {
      ws.onopen = ws.onclose = ws.onerror = ws.onmessage = null;
      try { if (sendEnd && this.state.phase === 'live' && ws.readyState === 1) ws.send(JSON.stringify({ type: 'end' })); }
      catch { /* The peer may already have gone away. */ }
      try { ws.close(); } catch { /* Continue releasing the microphone. */ }
    }
    this.subs.splice(0).forEach(s => s.remove());
    if (this.ownsAudio) {
      this.ownsAudio = false;
      void nativeOperation(() => this.deps.audio.stopDuplexSessionAsync()).catch(() => {});
    }
    this.patch({ ...initialCallState, phase });
  }

  async start() {
    if (['permission', 'connecting', 'live', 'completed'].includes(this.state.phase)) return;
    const id = ++this.epoch;
    const active = () => this.epoch === id;
    const audio = this.deps.audio;
    this.patch({ ...initialCallState, phase: 'permission' });
    try {
      if (!audio.isAvailable()) { this.release('unavailable'); return; }
      const permission = await audio.requestMicrophonePermission();
      if (!active()) return;
      if (!permission) { this.release('denied'); return; }
      this.ownsAudio = true;
      const started = await nativeOperation(() => active() ? audio.startDuplexSessionAsync() : Promise.resolve(false));
      if (!active()) return;
      if (!started || !audio.setMuted(true)) throw new Error('Audio unavailable');
      this.patch({ phase: 'connecting' });
      this.subs.push(audio.onAudioError(() => { if (active()) this.release('error'); }));
      this.timer = setTimeout(() => { if (active()) this.release('error'); }, 20_000);
      const token = await this.deps.token();
      if (!active()) return;
      if (!token) throw new Error('Authentication required');
      const ws = this.deps.connect();
      this.socket = ws;
      ws.onerror = ws.onclose = () => { if (active()) this.release('error'); };
      let authenticated = false;
      ws.onopen = () => {
        if (!active() || authenticated) return;
        try { ws.send(JSON.stringify({ type: 'auth', token })); authenticated = true; }
        catch { this.release('error'); }
      };
      this.subs.push(audio.onMicPcmChunk(({ data, sampleRate }) => {
        if (!active() || this.state.phase !== 'live' || this.state.muted || !data || sampleRate !== 16_000 || ws.readyState !== 1) return;
        try { ws.send(JSON.stringify({ type: 'audio', data })); }
        catch { this.release('error'); }
      }));
      this.subs.push(audio.onPlaybackState(({ isPlaying }) => {
        if (active() && this.state.phase === 'live' && isPlaying !== this.state.speaking) this.patch({ speaking: isPlaying });
      }));
      ws.onmessage = ({ data }) => {
        if (!active()) return;
        try {
          if (!authenticated || typeof data !== 'string') throw new Error('Invalid response');
          const m = JSON.parse(data);
          switch (m.type) {
            case 'ready':
              if (this.state.phase !== 'connecting') break;
              clearTimeout(this.timer);
              if (!audio.setMuted(false) || audio.setSpeakerMuted?.(false) === false) throw new Error('Audio unavailable');
              this.patch({ phase: 'live' });
              break;
            case 'audio':
              if (this.state.phase !== 'live' || typeof m.data !== 'string' || !audio.enqueuePcmPlayback(m.data, m.rate ?? 24_000)) throw new Error('Playback failed');
              break;
            case 'interrupted':
              audio.flushPlayback();
              this.patch({ speaking: false });
              break;
            case 'turn_complete':
              // Generation ended; queued PCM can still be playing. Native playback drives the avatar.
              break;
            case 'completed':
              this.release('completed');
              this.deps.completed();
              break;
            case 'error': this.release('error'); break;
          }
        } catch { if (active()) this.release('error'); }
      };
      if (ws.readyState === 1) ws.onopen();
    } catch (e) {
      if (active()) this.release((e as { code?: string })?.code === 'MIC_PERMISSION_DENIED' ? 'denied' : 'error');
    }
  }

  toggleMute() {
    if (this.state.phase !== 'live') return;
    const muted = !this.state.muted;
    try {
      if (!this.deps.audio.setMuted(muted)) throw new Error('Mute failed');
      this.patch({ muted });
    } catch { this.release('error'); }
  }

  pause() { this.release('paused'); }
  hangUp() { this.release('idle', true); }
}
