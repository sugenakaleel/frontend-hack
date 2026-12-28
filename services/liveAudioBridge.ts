import { PermissionsAndroid, Platform } from 'react-native';
import { browserLiveHandshake } from './browserLiveSocket';

import { publicConfig } from '@/config/env';
import { MasariLiveAudio } from '@/modules/masari-live-audio';
import {
  GeminiLiveCallController,
  type LiveAgentUiActionEvent,
  type LiveAudioEngineAdapter,
  type MinimalWebSocketLike,
} from '@/services/geminiLiveCallClient';
import { onboardingApi } from '@/services/onboardingApi';
import { secureTokenStorage } from '@/services/secureTokenStorage';
import type { MasariStudentProfile } from '@/types/onboarding';

export const nativeLiveAudioEngineAdapter: LiveAudioEngineAdapter = {
  isAvailable(): boolean {
    return MasariLiveAudio.isAvailable();
  },

  async requestMicrophonePermission(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      // iOS requests AVAudioSession record permission inside startDuplexSessionAsync
      return true;
    }
    const alreadyGranted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );
    if (alreadyGranted) {
      return true;
    }
    const status = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );
    return status === PermissionsAndroid.RESULTS.GRANTED;
  },

  startDuplexSessionAsync(): Promise<boolean> {
    return MasariLiveAudio.startDuplexSessionAsync();
  },

  stopDuplexSessionAsync(): Promise<boolean> {
    return MasariLiveAudio.stopDuplexSessionAsync();
  },

  setMuted(muted: boolean): boolean {
    return MasariLiveAudio.setMuted(muted);
  },

  setSpeakerMuted(muted: boolean): boolean {
    return MasariLiveAudio.setSpeakerMuted(muted);
  },

  flushPlayback(): boolean {
    return MasariLiveAudio.flushPlayback();
  },

  enqueuePcmPlayback(base64Pcm: string, sampleRate = 24_000): boolean {
    return MasariLiveAudio.enqueuePcmPlayback(base64Pcm, sampleRate);
  },

  onMicPcmChunk(cb) {
    return MasariLiveAudio.onMicPcmChunk(cb);
  },

  onPlaybackState(cb) {
    return MasariLiveAudio.onPlaybackState(cb);
  },

  onAudioError(cb) {
    return MasariLiveAudio.onAudioError(cb);
  },
};

export function createReactNativeWebSocket(
  url: string,
  headers: Record<string, string>,
): MinimalWebSocketLike {
  if (Platform.OS === 'web') {
    const target = browserLiveHandshake(url, headers.Authorization, location.origin);
    return new WebSocket(target.url, target.protocols) as unknown as MinimalWebSocketLike;
  }
  // React Native's built-in WebSocket accepts custom handshake headers in its 3rd argument
  const RNWebSocket = WebSocket as unknown as new (
    uri: string,
    protocols?: string | string[],
    options?: { headers?: Record<string, string> },
  ) => MinimalWebSocketLike;
  return new RNWebSocket(url, undefined, { headers });
}

export function createRuntimeGeminiLiveCallController(params: {
  readonly onProfilePersisted?: (profile: MasariStudentProfile) => void;
  readonly onOnboardingCompletedEvent?: (profile: MasariStudentProfile) => void;
  readonly onUiAction?: (event: LiveAgentUiActionEvent) => void;
}): GeminiLiveCallController {
  return new GeminiLiveCallController({
    apiBaseUrl: publicConfig.apiBaseUrl,
    issueSessionTicket: ({ mode, preferredLanguage }) =>
      onboardingApi.resumeOrStartLiveSession({ mode, preferredLanguage }),
    getBearerToken: () => secureTokenStorage.getAuthToken(),
    audioEngine: nativeLiveAudioEngineAdapter,
    createWebSocket: createReactNativeWebSocket,
    onProfilePersisted: params.onProfilePersisted,
    onOnboardingCompletedEvent: params.onOnboardingCompletedEvent,
    onUiAction: params.onUiAction,
  });
}
