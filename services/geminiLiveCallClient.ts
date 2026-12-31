import type { AppLanguage } from '../types/i18n.ts';
import type {
  LiveAssistantMode,
  LiveCallConnectionStatus,
  LiveSessionResumeResponse,
  LiveTranscriptEntry,
  MasariStudentProfile,
} from '../types/onboarding.ts';

const voiceMessages = {
  en: {
    timeout: 'Voice connection timed out before TawteenPro could respond. Tap Retry or complete your profile manually.',
    connection: 'TawteenPro voice connection encountered an error. Your saved progress is preserved.',
    session: 'Unable to start a secure voice session with TawteenPro.',
    unavailable: 'Live voice audio module is unavailable in this build. You can complete your profile manually.',
    device: 'Could not initialize the device microphone and speaker.',
    permission: 'Allow microphone access to start a voice call, or complete your profile manually.',
    interrupted: 'Live voice connection was interrupted. Your saved answers are preserved—tap Retry or continue manually.',
  },
  ar: {
    timeout: 'انتهت المهلة قبل أن يصل رد TawteenPro. أعد المحاولة أو أكمل ملفك يدويًا.',
    connection: 'حدث خلل في الاتصال الصوتي. ما حفظته من تقدم لم يتأثر.',
    session: 'تعذّر بدء المكالمة مع TawteenPro.',
    unavailable: 'المكالمة الصوتية غير متاحة في هذه النسخة. يمكنك إكمال ملفك يدويًا.',
    device: 'تعذّر تشغيل الميكروفون والسماعة في جهازك.',
    permission: 'يمكنك السماح باستخدام الميكروفون لبدء المكالمة أو إكمال ملفك يدويًا.',
    interrupted: 'انقطع الاتصال الصوتي. إجاباتك محفوظة. يمكنك إعادة المحاولة أو المتابعة يدويًا.',
  },
};

export function buildGeminiLiveWebSocketUrl(params: {
  readonly apiBaseUrl: string;
  readonly websocketPath: string;
  readonly sessionTicket: string;
  readonly mode: LiveAssistantMode;
  readonly language: AppLanguage;
}): string {
  const trimmedBase = params.apiBaseUrl.trim().replace(/\/+$/, '');
  if (!trimmedBase.startsWith('https://') && !trimmedBase.startsWith('http://')) {
    throw new Error('Invalid API base URL for Gemini Live WebSocket connection.');
  }
  const wsBase = trimmedBase.startsWith('https://')
    ? `wss://${trimmedBase.slice('https://'.length)}`
    : `ws://${trimmedBase.slice('http://'.length)}`;
  const pathPart = params.websocketPath.startsWith('/')
    ? params.websocketPath
    : `/${params.websocketPath}`;
  const url = new URL(`${wsBase}${pathPart}`);
  url.searchParams.set('ticket', params.sessionTicket);
  url.searchParams.set('mode', params.mode);
  url.searchParams.set('lang', params.language);
  return url.toString();
}

export function mergeStreamingTranscript(
  entries: readonly LiveTranscriptEntry[],
  incoming: {
    readonly speaker: 'student' | 'agent';
    readonly text: string;
    readonly finished: boolean;
  },
): LiveTranscriptEntry[] {
  const fragment = incoming.text;
  if (!fragment) {
    return [...entries];
  }

  const next = [...entries];
  const last = next[next.length - 1];

  if (last && last.speaker === incoming.speaker && !last.finished) {
    const needsSpace =
      last.text.length > 0 &&
      !/\s$/.test(last.text) &&
      !/^[\s.,!?;:،؟)]/.test(fragment);
    const joined = `${last.text}${needsSpace ? ' ' : ''}${fragment}`.replace(
      /\s+/g,
      ' ',
    );
    next[next.length - 1] = {
      ...last,
      text: incoming.finished ? joined.trim() : joined,
      finished: incoming.finished,
    };
    return next.slice(-24);
  }

  next.push({
    id: `tr-${Date.now()}-${next.length}`,
    speaker: incoming.speaker,
    text: incoming.finished ? fragment.trim() : fragment.replace(/^\s+/, ''),
    finished: incoming.finished,
  });
  return next.slice(-24);
}

export interface LiveAudioEngineAdapter {
  isAvailable(): boolean;
  requestMicrophonePermission(): Promise<boolean>;
  startDuplexSessionAsync(): Promise<boolean>;
  stopDuplexSessionAsync(): Promise<boolean>;
  setMuted(muted: boolean): boolean;
  setSpeakerMuted?(muted: boolean): boolean;
  flushPlayback(): boolean;
  enqueuePcmPlayback(base64Pcm: string, sampleRate?: number): boolean;
  onMicPcmChunk(
    cb: (evt: { data: string; sampleRate: number; rmsLevel: number }) => void,
  ): { remove(): void };
  onPlaybackState(
    cb: (evt: { isPlaying: boolean; rmsLevel: number }) => void,
  ): { remove(): void };
  onAudioError(
    cb: (evt: { code: string; message: string }) => void,
  ): { remove(): void };
}

export interface MinimalWebSocketLike {
  readonly readyState: number;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onclose: ((event: { code?: number; reason?: string }) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export interface LiveAgentUiActionEvent {
  readonly action: 'open_photo_capture' | 'enhance_existing_photo';
  readonly preferAiEnhancement: boolean;
  readonly profile: MasariStudentProfile | null;
}

export interface GeminiLiveCallSnapshot {
  readonly status: LiveCallConnectionStatus;
  readonly modelName: string;
  readonly isMuted: boolean;
  readonly isSpeakerMuted: boolean;
  readonly isAgentSpeaking: boolean;
  readonly micLevel: number;
  readonly speakerLevel: number;
  readonly transcripts: readonly LiveTranscriptEntry[];
  readonly lastSavedFields: readonly string[];
  readonly latestProfile: MasariStudentProfile | null;
  readonly onboardingCompleted: boolean;
  readonly errorMessage: string | null;
}

export class GeminiLiveCallController {
  private snapshot: GeminiLiveCallSnapshot = {
    status: 'idle',
    modelName: '',
    isMuted: false,
    isSpeakerMuted: false,
    isAgentSpeaking: false,
    micLevel: 0,
    speakerLevel: 0,
    transcripts: [],
    lastSavedFields: [],
    latestProfile: null,
    onboardingCompleted: false,
    errorMessage: null,
  };

  private readonly listeners = new Set<(snap: GeminiLiveCallSnapshot) => void>();
  private ws: MinimalWebSocketLike | null = null;
  private subs: Array<{ remove(): void }> = [];
  private handshakeTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalEnd = false;
  private callAttemptId = 0;

  private readonly apiBaseUrl: string;
  private readonly handshakeTimeoutMs: number;
  private readonly issueSessionTicket: (params: {
    mode: LiveAssistantMode;
    preferredLanguage: AppLanguage;
  }) => Promise<LiveSessionResumeResponse>;
  private readonly getBearerToken: () => Promise<string | null>;
  private readonly audioEngine: LiveAudioEngineAdapter;
  private readonly createWebSocket: (
    url: string,
    headers: Record<string, string>,
  ) => MinimalWebSocketLike;
  private readonly onProfilePersisted?: (profile: MasariStudentProfile) => void;
  private readonly onOnboardingCompletedEvent?: (
    profile: MasariStudentProfile,
  ) => void;
  private readonly onUiAction?: (event: LiveAgentUiActionEvent) => void;

  public constructor(params: {
    apiBaseUrl: string;
    handshakeTimeoutMs?: number;
    issueSessionTicket: (p: {
      mode: LiveAssistantMode;
      preferredLanguage: AppLanguage;
    }) => Promise<LiveSessionResumeResponse>;
    getBearerToken: () => Promise<string | null>;
    audioEngine: LiveAudioEngineAdapter;
    createWebSocket: (
      url: string,
      headers: Record<string, string>,
    ) => MinimalWebSocketLike;
    onProfilePersisted?: (profile: MasariStudentProfile) => void;
    onOnboardingCompletedEvent?: (profile: MasariStudentProfile) => void;
    onUiAction?: (event: LiveAgentUiActionEvent) => void;
  }) {
    this.apiBaseUrl = params.apiBaseUrl;
    this.handshakeTimeoutMs = params.handshakeTimeoutMs ?? 20_000;
    this.issueSessionTicket = params.issueSessionTicket;
    this.getBearerToken = params.getBearerToken;
    this.audioEngine = params.audioEngine;
    this.createWebSocket = params.createWebSocket;
    this.onProfilePersisted = params.onProfilePersisted;
    this.onOnboardingCompletedEvent = params.onOnboardingCompletedEvent;
    this.onUiAction = params.onUiAction;
  }

  public getSnapshot(): GeminiLiveCallSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: (snap: GeminiLiveCallSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<GeminiLiveCallSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  public async startCall(params: {
    readonly mode: LiveAssistantMode;
    readonly preferredLanguage: AppLanguage;
    readonly isReconnect?: boolean;
  }): Promise<boolean> {
    const messages = voiceMessages[params.preferredLanguage];
    const attemptId = ++this.callAttemptId;
    await this.cleanupTransport();
    if (attemptId !== this.callAttemptId) {
      return false;
    }
    this.intentionalEnd = false;

    this.emit({
      status: params.isReconnect ? 'reconnecting' : 'requesting_permission',
      errorMessage: null,
      isMuted: false,
      isSpeakerMuted: false,
      isAgentSpeaking: false,
      micLevel: 0,
      speakerLevel: 0,
    });

    const granted = await this.audioEngine.requestMicrophonePermission();
    if (attemptId !== this.callAttemptId) {
      return false;
    }
    if (!granted) {
      this.emit({
        status: 'permission_denied',
        errorMessage: messages.permission,
      });
      return false;
    }

    if (!this.audioEngine.isAvailable()) {
      this.emit({
        status: 'error',
        errorMessage: messages.unavailable,
      });
      return false;
    }

    this.emit({
      status: params.isReconnect ? 'reconnecting' : 'connecting',
    });

    let ticketRes: LiveSessionResumeResponse;
    try {
      ticketRes = await this.issueSessionTicket({
        mode: params.mode,
        preferredLanguage: params.preferredLanguage,
      });
    } catch {
      if (attemptId !== this.callAttemptId) {
        return false;
      }
      this.emit({
        status: 'error',
        errorMessage: messages.session,
      });
      return false;
    }

    if (attemptId !== this.callAttemptId) {
      return false;
    }

    this.emit({
      modelName: ticketRes.model,
      latestProfile: ticketRes.profile,
      onboardingCompleted: ticketRes.onboarding_completed,
    });
    if (this.onProfilePersisted) {
      this.onProfilePersisted(ticketRes.profile);
    }

    const wsUrl = buildGeminiLiveWebSocketUrl({
      apiBaseUrl: this.apiBaseUrl,
      websocketPath: ticketRes.websocket_path,
      sessionTicket: ticketRes.session_ticket,
      mode: params.mode,
      language: params.preferredLanguage,
    });

    const bearer = await this.getBearerToken();
    if (attemptId !== this.callAttemptId) {
      return false;
    }
    const headers: Record<string, string> = bearer
      ? { Authorization: `Bearer ${bearer}` }
      : {};

    try {
      if (!await this.audioEngine.startDuplexSessionAsync()) throw new Error('Audio unavailable');
    } catch {
      if (attemptId !== this.callAttemptId) {
        return false;
      }
      this.emit({
        status: 'error',
        errorMessage: messages.device,
      });
      return false;
    }

    if (attemptId !== this.callAttemptId) {
      await this.cleanupTransport();
      return false;
    }

    this.subs.push(
      this.audioEngine.onMicPcmChunk((evt) => {
        this.emit({ micLevel: this.snapshot.isMuted ? 0 : evt.rmsLevel });
        if (
          !this.snapshot.isMuted &&
          this.ws &&
          this.ws.readyState === 1 &&
          evt.data
        ) {
          try {
            this.ws.send(
              JSON.stringify({
                type: 'audio_chunk',
                data: evt.data,
                sample_rate: evt.sampleRate,
              }),
            );
          } catch {
            // Handled by ws.onclose / ws.onerror
          }
        }
      }),
      this.audioEngine.onPlaybackState((evt) => {
        this.emit({
          isAgentSpeaking: evt.isPlaying,
          speakerLevel: evt.isPlaying ? evt.rmsLevel : 0,
        });
      }),
      this.audioEngine.onAudioError(() => {
        this.emit({
          errorMessage: messages.device,
        });
      }),
    );

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const clearHandshakeTimeout = (): void => {
        if (this.handshakeTimer !== null) {
          clearTimeout(this.handshakeTimer);
          this.handshakeTimer = null;
        }
      };
      const finish = (ok: boolean): void => {
        clearHandshakeTimeout();
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };

      this.handshakeTimer = setTimeout(() => {
        if (
          attemptId === this.callAttemptId &&
          !this.intentionalEnd &&
          this.snapshot.status !== 'connected'
        ) {
          void this.cleanupTransport().then(() => {
            if (attemptId === this.callAttemptId) {
              this.emit({
                status: 'error',
                isAgentSpeaking: false,
                micLevel: 0,
                speakerLevel: 0,
                errorMessage: messages.timeout,
              });
            }
            finish(false);
          });
        }
      }, this.handshakeTimeoutMs);

      const socket = this.createWebSocket(wsUrl, headers);
      this.ws = socket;

      socket.onopen = () => {
        // Wait for server `session_ready` confirmation before reporting fully connected
      };

      socket.onmessage = (event) => {
        if (attemptId !== this.callAttemptId || typeof event.data !== 'string') {
          return;
        }
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type ?? '');

        if (type === 'session_ready') {
          const prof = (msg.profile as MasariStudentProfile | undefined) ?? this.snapshot.latestProfile;
          this.emit({
            status: 'connected',
            modelName: String(msg.model ?? this.snapshot.modelName),
            latestProfile: prof ?? null,
            errorMessage: null,
          });
          if (prof && this.onProfilePersisted) {
            this.onProfilePersisted(prof);
          }
          finish(true);
          return;
        }

        if (type === 'audio' && typeof msg.data === 'string') {
          if (!this.snapshot.isSpeakerMuted) {
            const sr = typeof msg.sample_rate === 'number' ? msg.sample_rate : 24_000;
            this.audioEngine.enqueuePcmPlayback(msg.data, sr);
          }
          return;
        }

        if (type === 'interrupted') {
          this.audioEngine.flushPlayback();
          this.emit({ isAgentSpeaking: false, speakerLevel: 0 });
          return;
        }

        if (type === 'transcript' && typeof msg.text === 'string') {
          const speaker = msg.speaker === 'student' ? 'student' : 'agent';
          this.emit({
            transcripts: mergeStreamingTranscript(this.snapshot.transcripts, {
              speaker,
              text: msg.text,
              finished: Boolean(msg.finished),
            }),
          });
          return;
        }

        if (type === 'profile_updated' && typeof msg.profile === 'object' && msg.profile !== null) {
          const updatedProfile = msg.profile as MasariStudentProfile;
          const savedFields = Array.isArray(msg.saved_fields)
            ? msg.saved_fields.map((f) => String(f))
            : [];
          this.emit({
            latestProfile: updatedProfile,
            lastSavedFields: savedFields,
            onboardingCompleted: Boolean(msg.onboarding_completed),
          });
          if (this.onProfilePersisted) {
            this.onProfilePersisted(updatedProfile);
          }
          return;
        }

        if (type === 'onboarding_completed' && typeof msg.profile === 'object' && msg.profile !== null) {
          const completedProfile = msg.profile as MasariStudentProfile;
          this.emit({
            latestProfile: completedProfile,
            onboardingCompleted: true,
          });
          if (this.onProfilePersisted) {
            this.onProfilePersisted(completedProfile);
          }
          if (this.onOnboardingCompletedEvent) {
            this.onOnboardingCompletedEvent(completedProfile);
          }
          return;
        }

        if (type === 'ui_action') {
          const rawAction = String(msg.action ?? '');
          if (
            rawAction === 'open_photo_capture' ||
            rawAction === 'enhance_existing_photo'
          ) {
            const actionProf =
              typeof msg.profile === 'object' && msg.profile !== null
                ? (msg.profile as MasariStudentProfile)
                : this.snapshot.latestProfile;
            if (actionProf) {
              this.emit({
                latestProfile: actionProf,
                onboardingCompleted:
                  actionProf.onboarding_completed ??
                  this.snapshot.onboardingCompleted,
              });
              if (this.onProfilePersisted) {
                this.onProfilePersisted(actionProf);
              }
            }
            if (this.onUiAction) {
              this.onUiAction({
                action: rawAction,
                preferAiEnhancement: Boolean(msg.prefer_ai_enhancement),
                profile: actionProf ?? null,
              });
            }
          }
          return;
        }

        if (type === 'call_ended') {
          const finalProfile =
            typeof msg.profile === 'object' && msg.profile !== null
              ? (msg.profile as MasariStudentProfile)
              : this.snapshot.latestProfile;
          if (finalProfile && this.onProfilePersisted) {
            this.onProfilePersisted(finalProfile);
          }
          this.intentionalEnd = true;
          void this.cleanupTransport().then(() => {
            this.emit({
              status: 'ended',
              latestProfile: finalProfile ?? null,
              isAgentSpeaking: false,
              micLevel: 0,
              speakerLevel: 0,
            });
          });
          return;
        }

        if (type === 'error') {
          this.emit({
            status: 'error',
            errorMessage: messages.connection,
          });
          finish(false);
        }
      };

      socket.onerror = () => {
        if (attemptId === this.callAttemptId && !this.intentionalEnd) {
          void this.cleanupTransport().then(() => {
            if (attemptId === this.callAttemptId) {
              this.emit({
                status: 'error',
                isAgentSpeaking: false,
                micLevel: 0,
                speakerLevel: 0,
                errorMessage: messages.interrupted,
              });
            }
            finish(false);
          });
        }
      };

      socket.onclose = () => {
        if (
          attemptId === this.callAttemptId &&
          !this.intentionalEnd &&
          this.snapshot.status !== 'error'
        ) {
          void this.cleanupTransport().then(() => {
            if (attemptId === this.callAttemptId) {
              this.emit({
                status: 'error',
                isAgentSpeaking: false,
                micLevel: 0,
                speakerLevel: 0,
                errorMessage: messages.interrupted,
              });
            }
            finish(false);
          });
        }
      };
    });
  }

  public toggleMute(): void {
    const nextMuted = !this.snapshot.isMuted;
    this.audioEngine.setMuted(nextMuted);
    this.emit({
      isMuted: nextMuted,
      micLevel: nextMuted ? 0 : this.snapshot.micLevel,
    });
  }

  public toggleSpeakerMute(): void {
    const nextSpeakerMuted = !this.snapshot.isSpeakerMuted;
    this.audioEngine.setSpeakerMuted?.(nextSpeakerMuted);
    if (nextSpeakerMuted) {
      this.audioEngine.flushPlayback();
    }
    this.emit({
      isSpeakerMuted: nextSpeakerMuted,
      isAgentSpeaking: nextSpeakerMuted ? false : this.snapshot.isAgentSpeaking,
      speakerLevel: nextSpeakerMuted ? 0 : this.snapshot.speakerLevel,
    });
  }

  public async endCall(): Promise<MasariStudentProfile | null> {
    const endingAttemptId = ++this.callAttemptId;
    this.intentionalEnd = true;
    if (this.ws && this.ws.readyState === 1) {
      try {
        this.ws.send(JSON.stringify({ type: 'end_call' }));
      } catch {
        // Ignore send errors while tearing down
      }
    }
    await this.cleanupTransport();
    if (endingAttemptId === this.callAttemptId) {
      this.emit({
        status: 'ended',
        isAgentSpeaking: false,
        micLevel: 0,
        speakerLevel: 0,
      });
    }
    return this.snapshot.latestProfile;
  }

  private async cleanupTransport(): Promise<void> {
    if (this.handshakeTimer !== null) {
      clearTimeout(this.handshakeTimer);
      this.handshakeTimer = null;
    }

    for (const sub of this.subs) {
      try {
        sub.remove();
      } catch {
        // Ignore
      }
    }
    this.subs = [];

    try {
      this.audioEngine.flushPlayback();
      await this.audioEngine.stopDuplexSessionAsync();
    } catch {
      // Ignore
    }

    if (this.ws) {
      const activeSocket = this.ws;
      this.ws = null;
      activeSocket.onopen = null;
      activeSocket.onmessage = null;
      activeSocket.onerror = null;
      activeSocket.onclose = null;
      try {
        activeSocket.close(1000, 'Client ended call');
      } catch {
        // Ignore
      }
    }
  }
}
