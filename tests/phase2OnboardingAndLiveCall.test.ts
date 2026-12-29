import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { resolveRouteRedirect } from '../features/auth/navigationGuard.ts';
import {
  MasariAuthController,
  type AuthProviderAdapter,
  type BackendSessionSyncAdapter,
  type MinimalFirebaseUser,
  type TokenStorageAdapter,
} from '../services/authController.ts';
import {
  buildGeminiLiveWebSocketUrl,
  GeminiLiveCallController,
  mergeStreamingTranscript,
  type LiveAudioEngineAdapter,
  type MinimalWebSocketLike,
} from '../services/geminiLiveCallClient.ts';
import {
  executeNativeGoogleSignInFlow,
  type NativeGoogleSignInSdkAdapter,
} from '../services/nativeGoogleSignInCore.ts';
import { loadPublicConfig } from '../config/env.ts';
import type { MasariStudentProfile } from '../types/onboarding.ts';

function createSampleProfile(
  overrides: Partial<MasariStudentProfile> = {},
): MasariStudentProfile {
  return {
    full_name: 'Ayla Al Mansoori',
    email: 'ayla@uaeu.ac.ae',
    email_read_only: true,
    phone_number: '',
    country_of_residence: '',
    preferred_language: 'en',
    education_level: '',
    career_interests: [],
    institution: '',
    major_or_course: '',
    graduation_year: null,
    academic_achievements: [],
    internship_experience: [],
    has_no_internship_experience: false,
    employment_experience: [],
    has_no_employment_experience: false,
    skills: [],
    projects: [],
    certifications: [],
    languages_spoken: [],
    linkedin_url: '',
    portfolio_or_github_url: '',
    career_goals: [],
    preferred_job_location: '',
    preferred_job_type: '',
    cv_document_ids: [],
    additional_information: '',
    additional_information_updated_at: null,
    onboarding_status: 'not_started',
    onboarding_completed: false,
    missing_mandatory_fields: [
      'phone_number',
      'country_of_residence',
      'education_level',
      'career_interests',
    ],
    missing_field_details: [],
    completion_percentage: 30,
    last_onboarding_topic: '',
    created_at: '2026-12-12T17:00:00Z',
    updated_at: '2026-12-12T17:00:00Z',
    completed_at: null,
    ...overrides,
  };
}

describe('Masari Phase 2 Onboarding Routing, Gemini Live Voice Client & Resilience Tests', () => {
  it('routes incomplete, new, missing-status, and completed users to registered Expo Router screens with zero +not-found collisions', async () => {
    // 1. Authenticated user with incomplete onboarding -> /(onboarding)/setup from root, auth, and app zones
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'root_index',
        onboardingCompleted: false,
      }),
      '/(onboarding)/setup',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'auth_group',
        onboardingCompleted: false,
      }),
      '/(onboarding)/setup',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'app_group',
        onboardingCompleted: false,
      }),
      '/(onboarding)/setup',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'onboarding_group',
        onboardingCompleted: false,
      }),
      null,
    );

    // 1b. Missing profile completion status (undefined) fails closed to /(onboarding)/setup rather than skipping onboarding
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'root_index',
        onboardingCompleted: undefined,
      }),
      '/(onboarding)/setup',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'auth_group',
      }),
      '/(onboarding)/setup',
    );

    // 2. Authenticated user with completed onboarding -> /(app) everywhere, never showing /(onboarding) again
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'root_index',
        onboardingCompleted: true,
      }),
      '/(app)',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'onboarding_group',
        onboardingCompleted: true,
      }),
      '/(app)',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'app_group',
        onboardingCompleted: true,
      }),
      null,
    );

    // 3. Unauthenticated user cannot enter /(onboarding) or /(app)
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'unauthenticated',
        zone: 'onboarding_group',
        onboardingCompleted: false,
      }),
      '/(auth)/login',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'unauthenticated',
        zone: 'app_group',
        onboardingCompleted: false,
      }),
      '/(auth)/login',
    );

    // 4. Verify against Expo Router's real runtime route matcher (getRoutes + getReactNavigationConfig + getStateFromPath)
    // using the ACTUAL files on disk in frontend/app/ that every single route destination resolves to a real screen and NEVER +not-found!
    const getRoutesMod = (await import(
      '../node_modules/expo-router/build/getRoutes.js'
    )) as {
      getRoutes: (ctx: unknown, opts: Record<string, unknown>) => unknown;
    };
    const navCfgMod = (await import(
      '../node_modules/expo-router/build/getReactNavigationConfig.js'
    )) as {
      getReactNavigationConfig: (tree: unknown, metaOnly: boolean) => unknown;
    };
    const stateFromPathMod = (await import(
      '../node_modules/expo-router/build/fork/getStateFromPath.js'
    )) as {
      getStateFromPath: (
        p: string,
        cfg: unknown,
      ) => { routes?: Array<{ name?: string; state?: { routes?: Array<{ name?: string }> } }> } | undefined;
    };

    const appDir = path.resolve(import.meta.dirname, '..', 'app');
    const collectFiles = (dir: string, prefix = '.'): Record<string, () => null> => {
      const acc: Record<string, () => null> = {};
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        const rel = `${prefix}/${entry.name}`;
        if (entry.isDirectory()) {
          Object.assign(acc, collectFiles(full, rel));
        } else if (
          /\.(tsx|ts)$/.test(entry.name) &&
          !entry.name.startsWith('+native-intent')
        ) {
          acc[rel] = () => null;
        }
      }
      return acc;
    };
    const diskFiles = collectFiles(appDir);
    const requireCtx = Object.assign((id: string) => ({ default: diskFiles[id] }), {
      keys: () => Object.keys(diskFiles),
      resolve: (id: string) => id,
      id: 'disk-app-ctx',
    });

    const routeTree = getRoutesMod.getRoutes(requireCtx, {
      ignoreEntryPoints: true,
      platform: 'android',
    });
    const navConfig = navCfgMod.getReactNavigationConfig(routeTree, false);

    // Every single guard output AND router.push/router.replace target in the codebase must resolve without +not-found
    const requiredAppDestinations = [
      '/',
      '/(auth)/login',
      '/(onboarding)/setup',
      '/(onboarding)/setup?autoCall=1',
      '/(onboarding)/manual',
      '/(app)',
      '/(app)/profile',
      '/(app)/profile?voice=1',
    ];
    for (const dest of requiredAppDestinations) {
      const resolved = stateFromPathMod.getStateFromPath(dest, navConfig);
      assert.ok(resolved?.routes && resolved.routes.length > 0, `Expected route state for ${dest}`);
      const topRouteName = resolved.routes[0]?.name;
      assert.notEqual(
        topRouteName,
        '+not-found',
        `Destination "${dest}" resolved to +not-found instead of a registered Expo Router screen!`,
      );
    }
  });

  it('verifies all 9 auth + onboarding routing lifecycle cases: unauth, new, incomplete, completed, restart restore, backend failure, missing status, post-login nav, and logout', async () => {
    let storedToken: string | null = null;
    const tokenStorage: TokenStorageAdapter = {
      getAuthToken: async () => storedToken,
      setAuthToken: async (tok) => {
        storedToken = tok;
      },
      clearAuthSession: async () => {
        storedToken = null;
      },
    };
    const user: MinimalFirebaseUser = {
      uid: 'uid-phase2-student',
      emailVerified: true,
      getIdToken: async () => 'jwt-phase2',
    };

    type ScenarioMode =
      | 'new_user'
      | 'incomplete'
      | 'missing_status'
      | 'completed'
      | 'backend_fail';
    let backendMode: ScenarioMode = 'new_user';
    let persistedUser: MinimalFirebaseUser | null = null;

    const authAdapter: AuthProviderAdapter = {
      initialize: () => ({ status: 'ready' }),
      subscribeAuthState(onUser) {
        onUser(persistedUser);
        return () => undefined;
      },
      signInWithGoogleTokens: async () => {
        persistedUser = user;
        return user;
      },
      signOut: async () => {
        persistedUser = null;
      },
      getCurrentUser: () => persistedUser,
    };

    const baseLocale = {
      app_language: 'en' as const,
      content_language: 'en',
      app_locale: {
        app_language: 'en' as const,
        locale: 'en-AE',
        text_direction: 'ltr' as const,
        is_rtl: false,
        label: 'English',
      },
      content_locale: {
        language: 'en',
        text_direction: 'ltr' as const,
        is_rtl: false,
      },
    };

    const backendAdapter: BackendSessionSyncAdapter = {
      isConfigured: () => true,
      bootstrapGoogleSession: async () => {
        if (backendMode === 'backend_fail') {
          throw Object.assign(new Error('Service temporarily unavailable'), {
            status: 503,
            code: 'service_unavailable',
          });
        }
        if (backendMode === 'new_user') {
          return {
            user_id: 'uid-phase2-student',
            is_new_user: true,
            auth_mode: 'firebase',
            sign_in_provider: 'google.com',
            email_verified: true,
            sign_in_count: 1,
            has_student_profile: false,
            onboarding_status: 'not_started',
            onboarding_completed: false,
            missing_mandatory_fields: [
              'phone_number',
              'country_of_residence',
              'education_level',
              'career_interests',
            ],
            completion_percentage: 30,
            ...baseLocale,
          };
        }
        if (backendMode === 'incomplete') {
          return {
            user_id: 'uid-phase2-student',
            is_new_user: false,
            auth_mode: 'firebase',
            sign_in_provider: 'google.com',
            email_verified: true,
            sign_in_count: 2,
            has_student_profile: false,
            onboarding_status: 'in_progress',
            onboarding_completed: false,
            missing_mandatory_fields: ['phone_number', 'career_interests'],
            completion_percentage: 50,
            ...baseLocale,
          };
        }
        if (backendMode === 'missing_status') {
          // Simulates response omitting onboarding_status / onboarding_completed fields
          return {
            user_id: 'uid-phase2-student',
            is_new_user: true,
            auth_mode: 'firebase',
            sign_in_provider: 'google.com',
            email_verified: true,
            sign_in_count: 1,
            has_student_profile: false,
            ...baseLocale,
          };
        }
        return {
          user_id: 'uid-phase2-student',
          is_new_user: false,
          auth_mode: 'firebase',
          sign_in_provider: 'google.com',
          email_verified: true,
          sign_in_count: 3,
          has_student_profile: true,
          onboarding_status: 'completed',
          onboarding_completed: true,
          missing_mandatory_fields: [],
          completion_percentage: 85,
          ...baseLocale,
        };
      },
      revokeSession: async () => ({}),
    };

    const controller = new MasariAuthController({
      authAdapter,
      backendAdapter,
      tokenStorage,
    });

    // Case 1: Unauthenticated user -> /(auth)/login
    await controller.startInitialization();
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'root_index',
      }),
      '/(auth)/login',
    );

    // Case 2 & 8: New authenticated user post-login navigation -> /(onboarding)/setup
    backendMode = 'new_user';
    const loginOk = await controller.completeGoogleSignIn({ idToken: 'google-oidc' });
    assert.equal(loginOk, true);
    assert.equal(controller.getSnapshot().session?.onboardingStatus, 'not_started');
    assert.equal(controller.getSnapshot().session?.onboardingCompleted, false);
    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'auth_group',
        onboardingCompleted: controller.getSnapshot().session?.onboardingCompleted,
      }),
      '/(onboarding)/setup',
    );

    // Case 3 & 5: Existing incomplete-profile user restored after app restart -> /(onboarding)/setup
    backendMode = 'incomplete';
    await controller.startInitialization();
    assert.equal(controller.getSnapshot().status, 'authenticated');
    assert.equal(controller.getSnapshot().session?.onboardingStatus, 'in_progress');
    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'root_index',
        onboardingCompleted: controller.getSnapshot().session?.onboardingCompleted,
      }),
      '/(onboarding)/setup',
    );

    // Case 7: Missing profile completion status on response -> defaults safely to /(onboarding)/setup
    backendMode = 'missing_status';
    await controller.startInitialization();
    assert.equal(controller.getSnapshot().session?.onboardingCompleted, false);
    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'root_index',
        onboardingCompleted: controller.getSnapshot().session?.onboardingCompleted,
      }),
      '/(onboarding)/setup',
    );

    // Live completion transitions route decision immediately to /(app)
    let emittedCount = 0;
    const unsubscribeSyncProbe = controller.subscribe(() => {
      emittedCount += 1;
    });
    controller.syncOnboardingProgress({
      onboardingStatus: 'completed',
      onboardingCompleted: true,
      missingMandatoryFields: [],
    });
    assert.equal(emittedCount, 1);
    const snapAfterFirstSync = controller.getSnapshot();
    // Repeated sync with identical onboarding state must be a no-op (prevents re-render/profile-fetch loops)
    controller.syncOnboardingProgress({
      onboardingStatus: 'completed',
      onboardingCompleted: true,
      missingMandatoryFields: [],
    });
    assert.equal(emittedCount, 1);
    assert.equal(controller.getSnapshot(), snapAfterFirstSync);
    unsubscribeSyncProbe();

    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'onboarding_group',
        onboardingCompleted: controller.getSnapshot().session?.onboardingCompleted,
      }),
      '/(app)',
    );

    // Case 4 & 5: Existing completed-profile user restored after app restart -> directly to /(app)
    backendMode = 'completed';
    await controller.startInitialization();
    assert.equal(controller.getSnapshot().session?.onboardingCompleted, true);
    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'root_index',
        onboardingCompleted: controller.getSnapshot().session?.onboardingCompleted,
      }),
      '/(app)',
    );

    // Case 6: Backend failure during startup restoration -> init_error (never navigates to broken route or skips auth)
    backendMode = 'backend_fail';
    await controller.startInitialization();
    assert.equal(controller.getSnapshot().status, 'init_error');
    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'root_index',
      }),
      null,
    );

    // Case 9: Logout clears session and returns user to /(auth)/login
    await controller.signOut();
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'app_group',
      }),
      '/(auth)/login',
    );
  });

  it('handles microphone permission denial, bidirectional audio, barge-in flush, mid-call end preservation, and connection drop gracefully', async () => {
    const wsUrl = buildGeminiLiveWebSocketUrl({
      apiBaseUrl: 'https://career-compass-uae-api-vz6ypnlarq-ue.a.run.app',
      websocketPath: '/api/v1/onboarding/live',
      sessionTicket: 'ticket-abc',
      mode: 'onboarding',
      language: 'ar',
    });
    assert.equal(
      wsUrl,
      'wss://career-compass-uae-api-vz6ypnlarq-ue.a.run.app/api/v1/onboarding/live?ticket=ticket-abc&mode=onboarding&lang=ar',
    );

    // Streaming caption merger coalesces partial fragments per speaker cleanly
    let captions = mergeStreamingTranscript([], {
      speaker: 'agent',
      text: 'Welcome to ',
      finished: false,
    });
    captions = mergeStreamingTranscript(captions, {
      speaker: 'agent',
      text: 'Masari!',
      finished: true,
    });
    assert.equal(captions.length, 1);
    assert.equal(captions[0]?.text, 'Welcome to Masari!');

    let micAllowed = false;
    let flushCount = 0;
    let playedChunks = 0;
    let mutedState = false;
    const harness: {
      micListener:
        | ((e: { data: string; sampleRate: number; rmsLevel: number }) => void)
        | null;
      activeSocket: MinimalWebSocketLike | null;
    } = {
      micListener: null,
      activeSocket: null,
    };

    const fakeAudioEngine: LiveAudioEngineAdapter = {
      isAvailable: () => true,
      requestMicrophonePermission: async () => micAllowed,
      startDuplexSessionAsync: async () => true,
      stopDuplexSessionAsync: async () => true,
      setMuted(m) {
        mutedState = m;
        return true;
      },
      flushPlayback() {
        flushCount += 1;
        return true;
      },
      enqueuePcmPlayback() {
        playedChunks += 1;
        return true;
      },
      onMicPcmChunk(cb) {
        harness.micListener = cb;
        return {
          remove: () => {
            harness.micListener = null;
          },
        };
      },
      onPlaybackState: () => ({ remove: () => undefined }),
      onAudioError: () => ({ remove: () => undefined }),
    };

    const sentPayloads: Array<Record<string, unknown>> = [];
    const persistedProfiles: MasariStudentProfile[] = [];

    const callController = new GeminiLiveCallController({
      apiBaseUrl: 'https://career-compass-uae-api-vz6ypnlarq-ue.a.run.app',
      issueSessionTicket: async ({ mode, preferredLanguage }) => ({
        session_ticket: 'short-lived-ticket',
        expires_in_seconds: 180,
        websocket_path: '/api/v1/onboarding/live',
        model: 'gemini-live-2.5-flash-native-audio',
        mode,
        language: preferredLanguage,
        onboarding_status: 'not_started',
        onboarding_completed: false,
        missing_mandatory_fields: ['phone_number'],
        missing_field_details: [],
        profile: createSampleProfile(),
      }),
      getBearerToken: async () => 'firebase-id-token',
      audioEngine: fakeAudioEngine,
      createWebSocket: () => {
        const sock: MinimalWebSocketLike = {
          readyState: 1,
          onopen: null,
          onmessage: null,
          onerror: null,
          onclose: null,
          send(raw) {
            sentPayloads.push(JSON.parse(raw) as Record<string, unknown>);
          },
          close() {
            return undefined;
          },
        };
        harness.activeSocket = sock;
        queueMicrotask(() => {
          sock.onmessage?.({
            data: JSON.stringify({
              type: 'session_ready',
              model: 'gemini-live-2.5-flash-native-audio',
              profile: createSampleProfile(),
            }),
          });
        });
        return sock;
      },
      onProfilePersisted: (prof) => {
        persistedProfiles.push(prof);
      },
    });

    // 1. Microphone permission denial -> status 'permission_denied', zero WebSocket connections opened
    const deniedOk = await callController.startCall({
      mode: 'onboarding',
      preferredLanguage: 'en',
    });
    assert.equal(deniedOk, false);
    assert.equal(callController.getSnapshot().status, 'permission_denied');
    assert.equal(Boolean(harness.activeSocket), false);

    micAllowed = true;
    fakeAudioEngine.startDuplexSessionAsync = async () => false;
    assert.equal(await callController.startCall({ mode: 'onboarding', preferredLanguage: 'ar' }), false);
    assert.equal(callController.getSnapshot().errorMessage, 'تعذّر تشغيل الميكروفون والسماعة في جهازك.');
    assert.equal(Boolean(harness.activeSocket), false);
    fakeAudioEngine.startDuplexSessionAsync = async () => true;

    // 2. Grant permission -> live call connects, exchanges audio, saves partial profile, handles barge-in, and ends cleanly
    const connectedOk = await callController.startCall({
      mode: 'onboarding',
      preferredLanguage: 'en',
    });
    assert.equal(connectedOk, true);
    assert.equal(callController.getSnapshot().status, 'connected');
    assert.equal(
      callController.getSnapshot().modelName,
      'gemini-live-2.5-flash-native-audio',
    );

    // Mic audio chunk forwarded over WebSocket; when muted, mic chunks are suppressed
    harness.micListener?.({ data: 'cGNtMTY=', sampleRate: 16_000, rmsLevel: 0.4 });
    assert.equal(sentPayloads.length, 1);
    assert.equal(sentPayloads[0]?.type, 'audio_chunk');

    callController.toggleMute();
    assert.equal(mutedState, true);
    assert.equal(callController.getSnapshot().isMuted, true);
    harness.micListener?.({ data: 'cGNtMTY=', sampleRate: 16_000, rmsLevel: 0.4 });
    assert.equal(sentPayloads.length, 1);

    // Incoming Gemini audio + speaker mute gate + barge-in interruption + live tool save
    harness.activeSocket?.onmessage?.({
      data: JSON.stringify({
        type: 'audio',
        data: 'cGNtMjRr',
        sample_rate: 24_000,
      }),
    });
    assert.equal(playedChunks, 1);

    // Speaker mute suppresses playback enqueuing while transcripts still flow
    callController.toggleSpeakerMute();
    assert.equal(callController.getSnapshot().isSpeakerMuted, true);
    harness.activeSocket?.onmessage?.({
      data: JSON.stringify({
        type: 'audio',
        data: 'cGNtMjRr',
        sample_rate: 24_000,
      }),
    });
    assert.equal(playedChunks, 1);
    callController.toggleSpeakerMute();
    assert.equal(callController.getSnapshot().isSpeakerMuted, false);
    harness.activeSocket?.onmessage?.({
      data: JSON.stringify({
        type: 'audio',
        data: 'cGNtMjRr',
        sample_rate: 24_000,
      }),
    });
    assert.equal(playedChunks, 2);

    harness.activeSocket?.onmessage?.({
      data: JSON.stringify({ type: 'interrupted' }),
    });
    assert.ok(flushCount >= 1);

    const partialSaved = createSampleProfile({
      country_of_residence: 'United Arab Emirates',
      onboarding_status: 'in_progress',
      missing_mandatory_fields: ['phone_number', 'education_level', 'career_interests'],
    });
    harness.activeSocket?.onmessage?.({
      data: JSON.stringify({
        type: 'profile_updated',
        saved_fields: ['country_of_residence'],
        onboarding_completed: false,
        profile: partialSaved,
      }),
    });
    assert.deepEqual(callController.getSnapshot().lastSavedFields, [
      'country_of_residence',
    ]);
    assert.equal(
      callController.getSnapshot().latestProfile?.country_of_residence,
      'United Arab Emirates',
    );

    // Unexpected connection error preserves saved profile state for manual fallback or reconnect
    harness.activeSocket?.onerror?.(new Error('Network drop'));
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(callController.getSnapshot().status, 'error');
    assert.equal(
      callController.getSnapshot().latestProfile?.country_of_residence,
      'United Arab Emirates',
    );

    // Reconnect and end call intentionally -> returns preserved profile
    const reconnectedOk = await callController.startCall({
      mode: 'onboarding',
      preferredLanguage: 'en',
      isReconnect: true,
    });
    assert.equal(reconnectedOk, true);
    const endedProfile = await callController.endCall();
    assert.equal(callController.getSnapshot().status, 'ended');
    assert.ok(endedProfile !== null);
    assert.ok(persistedProfiles.length >= 2);
  });

  it('verifies native Google Credential Manager sign-in flow, explicit Arabic language persistence, and 100% EN/AR translation parity', async () => {
    const validConfig = loadPublicConfig({
      EXPO_PUBLIC_API_BASE_URL: 'https://career-compass-uae-api-vz6ypnlarq-ue.a.run.app',
      EXPO_PUBLIC_FIREBASE_API_KEY: 'AIzaTestPublicKeyOnly0000000000000000',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'gen-lang-client-07927116-97820',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:761757836184:web:1fd983b9bdae9f53b941ed',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:
        '761757836184-webclient123.apps.googleusercontent.com',
      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID:
        '761757836184-androidclient123.apps.googleusercontent.com',
      EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID:
        '761757836184-iosclient123.apps.googleusercontent.com',
    });

    let sdkMode: 'success' | 'cancelled' | 'developer_error' = 'success';
    let configuredWebId = '';
    const fakeSdk: NativeGoogleSignInSdkAdapter = {
      configure(params) {
        configuredWebId = params.webClientId;
      },
      hasPlayServices: async () => true,
      signIn: async () => {
        if (sdkMode === 'cancelled') {
          return { type: 'cancelled', data: null };
        }
        if (sdkMode === 'developer_error') {
          throw Object.assign(new Error('DEVELOPER_ERROR'), { code: '10' });
        }
        return {
          type: 'success',
          data: { idToken: 'header.payload.signature' },
        };
      },
      getTokens: async () => ({
        idToken: 'header.payload.signature',
        accessToken: 'google-access-tok',
      }),
      signOut: async () => null,
    };

    const okNative = await executeNativeGoogleSignInFlow({
      sdk: fakeSdk,
      config: validConfig,
      platform: 'android',
    });
    assert.equal(okNative.type, 'success');
    assert.equal(
      configuredWebId,
      '761757836184-webclient123.apps.googleusercontent.com',
    );

    sdkMode = 'cancelled';
    const cancelledNative = await executeNativeGoogleSignInFlow({
      sdk: fakeSdk,
      config: validConfig,
      platform: 'android',
    });
    assert.equal(cancelledNative.type, 'cancelled');

    sdkMode = 'developer_error';
    const devErrNative = await executeNativeGoogleSignInFlow({
      sdk: fakeSdk,
      config: validConfig,
      platform: 'android',
    });
    assert.equal(devErrNative.type, 'error');
    if (devErrNative.type === 'error') {
      assert.equal(devErrNative.code, 'developer_error');
    }

    // Explicit Arabic selection must never be reset to English by a stale server fallback
    let currentAppLang: 'en' | 'ar' = 'ar';
    let lastExplicitSent: boolean | undefined;
    const arabicController = new MasariAuthController({
      authAdapter: {
        initialize: () => ({ status: 'ready' }),
        subscribeAuthState: (onUser) => {
          onUser({
            uid: 'uid-arabic-student',
            emailVerified: true,
            getIdToken: async () => 'jwt-arabic',
          });
          return () => undefined;
        },
        signInWithGoogleTokens: async () => ({
          uid: 'uid-arabic-student',
          emailVerified: true,
          getIdToken: async () => 'jwt-arabic',
        }),
        signOut: async () => undefined,
        getCurrentUser: () => null,
      },
      backendAdapter: {
        isConfigured: () => true,
        bootstrapGoogleSession: async (_tok, _lang, explicit) => {
          lastExplicitSent = explicit;
          return {
            user_id: 'uid-arabic-student',
            is_new_user: false,
            auth_mode: 'firebase',
            sign_in_provider: 'google.com',
            email_verified: true,
            sign_in_count: 2,
            has_student_profile: true,
            onboarding_status: 'completed',
            onboarding_completed: true,
            missing_mandatory_fields: [],
            completion_percentage: 88,
            // Simulate server returning 'en' — must NOT clobber explicit 'ar'!
            app_language: 'en',
            content_language: 'en',
            app_locale: {
              app_language: 'en',
              locale: 'en-AE',
              text_direction: 'ltr',
              is_rtl: false,
              label: 'English',
            },
            content_locale: {
              language: 'en',
              text_direction: 'ltr',
              is_rtl: false,
            },
          };
        },
        revokeSession: async () => ({}),
      },
      tokenStorage: {
        getAuthToken: async () => null,
        setAuthToken: async () => undefined,
        clearAuthSession: async () => undefined,
      },
      getAppLanguage: () => currentAppLang,
      getHasExplicitLanguageChoice: () => true,
      onBackendLanguageResolved: (lang) => {
        currentAppLang = lang;
      },
    });

    await arabicController.startInitialization();
    assert.equal(lastExplicitSent, true);
    assert.equal(currentAppLang, 'ar');

    // Verify 100% EN <-> AR translation key parity across common.json
    const enJson = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), 'locales/en/common.json'),
        'utf-8',
      ),
    ) as Record<string, Record<string, string>>;
    const arJson = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), 'locales/ar/common.json'),
        'utf-8',
      ),
    ) as Record<string, Record<string, string>>;

    assert.deepEqual(Object.keys(enJson).sort(), Object.keys(arJson).sort());
    for (const section of Object.keys(enJson)) {
      const enKeys = Object.keys(enJson[section] ?? {}).sort();
      const arKeys = Object.keys(arJson[section] ?? {}).sort();
      assert.deepEqual(
        enKeys,
        arKeys,
        `Locale section "${section}" key mismatch between EN and AR`,
      );
    }
  });

  it('surfaces genuine handshake timeout error and protects auto-start language switches from endCall races', async () => {
    let sendReadyOnConnect = false;
    const audioAdapter: LiveAudioEngineAdapter = {
      isAvailable: () => true,
      requestMicrophonePermission: async () => true,
      startDuplexSessionAsync: async () => true,
      stopDuplexSessionAsync: async () => true,
      setMuted: () => true,
      setSpeakerMuted: () => true,
      flushPlayback: () => true,
      enqueuePcmPlayback: () => true,
      onMicPcmChunk: () => ({ remove: () => undefined }),
      onPlaybackState: () => ({ remove: () => undefined }),
      onAudioError: () => ({ remove: () => undefined }),
    };

    const controller = new GeminiLiveCallController({
      apiBaseUrl: 'https://career-compass-uae-api-vz6ypnlarq-ue.a.run.app',
      handshakeTimeoutMs: 35,
      issueSessionTicket: async ({ mode, preferredLanguage }) => ({
        session_ticket: 'ticket-timeout-test',
        expires_in_seconds: 180,
        websocket_path: '/api/v1/onboarding/live',
        model: 'gemini-live-2.5-flash-native-audio',
        mode,
        language: preferredLanguage,
        onboarding_status: 'not_started',
        onboarding_completed: false,
        missing_mandatory_fields: ['phone_number'],
        missing_field_details: [],
        profile: createSampleProfile({ preferred_language: preferredLanguage }),
      }),
      getBearerToken: async () => 'jwt-token',
      audioEngine: audioAdapter,
      createWebSocket: () => {
        const sock: MinimalWebSocketLike = {
          readyState: 1,
          onopen: null,
          onmessage: null,
          onerror: null,
          onclose: null,
          send: () => undefined,
          close: () => undefined,
        };
        if (sendReadyOnConnect) {
          queueMicrotask(() => {
            sock.onmessage?.({
              data: JSON.stringify({
                type: 'session_ready',
                model: 'gemini-live-2.5-flash-native-audio',
                profile: createSampleProfile(),
              }),
            });
          });
        }
        return sock;
      },
    });

    // 1. Stalled WebSocket without session_ready must transition to genuine 'error' state
    const timedOutOk = await controller.startCall({
      mode: 'onboarding',
      preferredLanguage: 'en',
    });
    assert.equal(timedOutOk, false);
    assert.equal(controller.getSnapshot().status, 'error');

    // 2. Subsequent Retry connects cleanly, and immediate endCall() + startCall('ar') race keeps 'connected'
    sendReadyOnConnect = true;
    const retryOk = await controller.startCall({
      mode: 'onboarding',
      preferredLanguage: 'en',
      isReconnect: true,
    });
    assert.equal(retryOk, true);
    assert.equal(controller.getSnapshot().status, 'connected');

    const pendingEnd = controller.endCall();
    const switchedLangOk = await controller.startCall({
      mode: 'onboarding',
      preferredLanguage: 'ar',
    });
    await pendingEnd;
    assert.equal(switchedLangOk, true);
    assert.equal(controller.getSnapshot().status, 'connected');
    await controller.endCall();
  });
});
