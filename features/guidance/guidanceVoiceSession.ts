import type { LiveAudioEngineAdapter, MinimalWebSocketLike } from '../../services/geminiLiveCallClient.ts';

export type VoiceStatus = 'permission' | 'connecting' | 'listening' | 'denied' | 'unavailable' | 'error' | 'paused' | 'saving' | 'unsaved';
export interface VoiceState {
  status: VoiceStatus;
  speaking: boolean;
  muted: boolean;
  user: string;
  assistant: string;
}
export interface VoiceTurn { user_text: string; assistant_text: string; turn_id: string }
interface Dependencies {
  audio: LiveAudioEngineAdapter;
  connect: () => Promise<MinimalWebSocketLike>;
  persist: (turn: VoiceTurn) => Promise<unknown>;
  makeId: () => string;
  update: (state: VoiceState) => void;
}
export const initialVoiceState: VoiceState = { status: 'paused', speaking: false, muted: false, user: '', assistant: '' };

// The native duplex engine is shared across mounts; finish stopping it before the next start.
let nativeTail = Promise.resolve();
function nativeOperation<T>(operation: () => Promise<T>) {
  const result = nativeTail.then(operation);
  nativeTail = result.then(() => undefined, () => undefined);
  return result;
}

export class GuidanceVoiceSession {
  private state = initialVoiceState;
  private attempt = 0;
  private socket: MinimalWebSocketLike | null = null;
  private subs: { remove(): void }[] = [];
  private audioRequested = false;
  private timeout?: ReturnType<typeof setTimeout>;
  private draft = { user: '', assistant: '' };
  private pending: VoiceTurn[] = [];
  private saving?: Promise<void>;
  private deps: Dependencies;
  constructor(deps: Dependencies) { this.deps = deps; }

  private patch(change: Partial<VoiceState>) {
    this.state = { ...this.state, ...change };
    this.deps.update(this.state);
  }

  private flush(): Promise<void> {
    if (!this.saving) {
      this.saving = (async () => {
        while (this.pending[0]) {
          await this.deps.persist(this.pending[0]);
          this.pending.shift();
        }
      })().finally(() => { this.saving = undefined; });
    }
    return this.saving;
  }

  private captureTranscribedExchange() {
    const user_text = this.draft.user.trim(), assistant_text = this.draft.assistant.trim();
    this.draft = { user: '', assistant: '' };
    if (user_text && assistant_text) {
      this.pending.push({ user_text, assistant_text, turn_id: this.deps.makeId() });
    }
  }

  private release() {
    ++this.attempt;
    clearTimeout(this.timeout);
    const ws = this.socket;
    this.socket = null;
    if (ws) {
      ws.onopen = ws.onclose = ws.onerror = ws.onmessage = null;
      ws.close();
    }
    this.subs.splice(0).forEach(s => s.remove());
    this.captureTranscribedExchange();
    if (this.audioRequested) {
      this.audioRequested = false;
      return nativeOperation(() => this.deps.audio.stopDuplexSessionAsync()).catch(() => false);
    }
    return Promise.resolve(false);
  }

  private stop(status: VoiceStatus) {
    const stopping = this.release();
    this.patch({ status, muted: false, speaking: false });
    return stopping;
  }

  async start() {
    await this.stop('permission');
    if (this.state.status !== 'permission') return;
    const id = ++this.attempt;
    const active = () => id === this.attempt;
    const audio = this.deps.audio;
    try {
      if (!audio.isAvailable()) { this.patch({ status: 'unavailable' }); return; }
      const granted = await audio.requestMicrophonePermission();
      if (!active()) return;
      if (!granted) { this.patch({ status: 'denied' }); return; }
      this.audioRequested = true;
      const started = await nativeOperation(() => active() ? audio.startDuplexSessionAsync() : Promise.resolve(false));
      if (!active()) return;
      if (!started) throw new Error('Unavailable');
      audio.setMuted(false);
      audio.setSpeakerMuted?.(false);
      this.patch({ status: 'connecting' });
      this.timeout = setTimeout(() => { if (active()) void this.stop('error'); }, 20_000);
      const ws = await this.deps.connect();
      if (!active()) { ws.close(); return; }
      this.socket = ws;
      this.subs.push(audio.onMicPcmChunk(({ data, sampleRate }) => {
        if (active() && this.state.status === 'listening' && !this.state.muted && ws.readyState === 1) {
          try { ws.send(JSON.stringify({ type: 'audio', data, rate: sampleRate })); }
          catch { void this.stop('error'); }
        }
      }));
      this.subs.push(audio.onPlaybackState(({ isPlaying }) => {
        if (active() && this.state.speaking !== isPlaying) this.patch({ speaking: isPlaying });
      }));
      this.subs.push(audio.onAudioError(() => { if (active()) void this.stop('error'); }));
      ws.onerror = ws.onclose = () => { if (active()) void this.stop('error'); };
      ws.onmessage = ({ data }) => {
        if (!active() || typeof data !== 'string') return;
        try {
          const m = JSON.parse(data);
          if (m.type === 'ready') { clearTimeout(this.timeout); this.patch({ status: 'listening' }); }
          if (m.type === 'audio' && !audio.enqueuePcmPlayback(m.data, 24_000)) void this.stop('error');
          if (m.type === 'transcript' && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string') {
            const role: 'user' | 'assistant' = m.role;
            this.draft[role] += m.text;
            this.patch(this.draft);
          }
          if (m.type === 'interrupted' || m.type === 'turn_complete') {
            if (m.type === 'interrupted') audio.flushPlayback();
            this.captureTranscribedExchange();
            if (this.pending.length) {
              void this.flush().catch(() => { if (active()) void this.stop('unsaved'); });
            }
          }
        } catch { void this.stop('error'); }
      };
    } catch (e) {
      if (active()) void this.stop((e as {code?: string})?.code === 'MIC_PERMISSION_DENIED' ? 'denied' : 'error');
    }
  }

  mute() {
    if (this.state.status !== 'listening') return;
    const muted = !this.state.muted;
    try {
      this.deps.audio.setMuted(muted);
      this.patch({ muted });
      if (muted) this.socket?.send(JSON.stringify({ type: 'mute' }));
    } catch { void this.stop('error'); }
  }

  awaitingPermission() { return this.state.status === 'permission'; }

  pause() { void this.stop(this.pending.length && !this.saving ? 'unsaved' : 'paused'); }

  async finish() {
    const stopping = this.stop('saving');
    try { await stopping; await this.flush(); return true; }
    catch { this.patch({ status: 'unsaved' }); return false; }
  }
}
