import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

export interface MicPcmChunkEvent {
  readonly data: string;
  readonly sampleRate: number;
  readonly rmsLevel: number;
}

export interface PlaybackStateEvent {
  readonly isPlaying: boolean;
  readonly rmsLevel: number;
}

export interface AudioErrorEvent {
  readonly code: string;
  readonly message: string;
}

interface MasariLiveAudioNativeModule {
  startDuplexSessionAsync(): Promise<boolean>;
  stopDuplexSessionAsync(): Promise<boolean>;
  setMuted(muted: boolean): boolean;
  setSpeakerMuted?(muted: boolean): boolean;
  flushPlayback(): boolean;
  enqueuePcmPlayback(base64Pcm: string, sampleRate: number): boolean;
  applyRtlAndReloadAsync?(isRtl: boolean): Promise<boolean>;
  addListener(
    eventName: 'onMicPcmChunk',
    listener: (event: MicPcmChunkEvent) => void,
  ): EventSubscription;
  addListener(
    eventName: 'onPlaybackState',
    listener: (event: PlaybackStateEvent) => void,
  ): EventSubscription;
  addListener(
    eventName: 'onAudioError',
    listener: (event: AudioErrorEvent) => void,
  ): EventSubscription;
}

const nativeModule =
  requireOptionalNativeModule<MasariLiveAudioNativeModule>('MasariLiveAudio');

export const MasariLiveAudio = {
  isAvailable(): boolean {
    return nativeModule !== null;
  },

  async startDuplexSessionAsync(): Promise<boolean> {
    if (!nativeModule) {
      throw new Error(
        'MasariLiveAudio native module is not linked in this binary. Rebuild the development client.',
      );
    }
    return nativeModule.startDuplexSessionAsync();
  },

  async stopDuplexSessionAsync(): Promise<boolean> {
    if (!nativeModule) {
      return false;
    }
    return nativeModule.stopDuplexSessionAsync();
  },

  setMuted(muted: boolean): boolean {
    if (!nativeModule) {
      return false;
    }
    return nativeModule.setMuted(muted);
  },

  setSpeakerMuted(muted: boolean): boolean {
    if (!nativeModule || typeof nativeModule.setSpeakerMuted !== 'function') {
      return false;
    }
    return nativeModule.setSpeakerMuted(muted);
  },

  flushPlayback(): boolean {
    if (!nativeModule) {
      return false;
    }
    return nativeModule.flushPlayback();
  },

  enqueuePcmPlayback(base64Pcm: string, sampleRate = 24_000): boolean {
    if (!nativeModule) {
      return false;
    }
    return nativeModule.enqueuePcmPlayback(base64Pcm, sampleRate);
  },

  async applyRtlAndReloadAsync(isRtl: boolean): Promise<boolean> {
    if (!nativeModule || typeof nativeModule.applyRtlAndReloadAsync !== 'function') {
      return false;
    }
    return nativeModule.applyRtlAndReloadAsync(isRtl);
  },

  onMicPcmChunk(listener: (event: MicPcmChunkEvent) => void): EventSubscription {
    if (!nativeModule) {
      return { remove: () => undefined };
    }
    return nativeModule.addListener('onMicPcmChunk', listener);
  },

  onPlaybackState(listener: (event: PlaybackStateEvent) => void): EventSubscription {
    if (!nativeModule) {
      return { remove: () => undefined };
    }
    return nativeModule.addListener('onPlaybackState', listener);
  },

  onAudioError(listener: (event: AudioErrorEvent) => void): EventSubscription {
    if (!nativeModule) {
      return { remove: () => undefined };
    }
    return nativeModule.addListener('onAudioError', listener);
  },
};
