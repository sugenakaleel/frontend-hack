import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { redirectSystemPath } from '../app/+native-intent.ts';
import { loadPublicConfig } from '../config/env.ts';
import {
  computeLoginMascotSize,
  computeVisibleLogoDimensions,
  LOGIN_BUTTON_METRICS,
  MASARI_LOGO_ASSET_METRICS,
} from '../features/auth/loginLayoutMetrics.ts';
import {
  resolveRouteRedirect,
  shouldHoldNativeSplash,
} from '../features/auth/navigationGuard.ts';
import {
  MasariAuthController,
  type AuthProviderAdapter,
  type BackendSessionSyncAdapter,
  type MinimalFirebaseUser,
  type TokenStorageAdapter,
} from '../services/authController.ts';
import { runDevAuthAndBackendDiagnostics } from '../services/authDiagnostics.ts';
import {
  MalformedBackendSessionError,
  validateBackendGoogleSessionResponse,
} from '../services/authSchemas.ts';
import {
  clearAuthStageEvents,
  getRecentAuthStageEvents,
  recordAuthDiagnosticStage,
} from '../services/authStageLogger.ts';
import { resolveGoogleOAuthPlan } from '../services/googleOAuthCore.ts';
import {
  loginScreenPalette,
  masariColors,
  resolveSansFontFamily,
} from '../styles/tokens.ts';
import type { BackendGoogleSessionResponse } from '../types/auth.ts';
import { redactLogString } from '../utils/logger.ts';
import type { AppLanguage } from '../types/i18n.ts';

function createMockTokenStorage(): TokenStorageAdapter & { current: () => string | null; clearedCount: () => number } {
  let stored: string | null = null;
  let cleared = 0;
  return {
    async getAuthToken() {
      return stored;
    },
    async setAuthToken(token: string) {
      stored = token;
    },
    async clearAuthSession() {
      stored = null;
      cleared += 1;
    },
    current: () => stored,
    clearedCount: () => cleared,
  };
}

function createMockBackendSession(overrides: Partial<BackendGoogleSessionResponse> = {}): BackendGoogleSessionResponse {
  return {
    user_id: 'firebase-uid-student-1',
    is_new_user: false,
    auth_mode: 'firebase',
    sign_in_provider: 'google.com',
    email_verified: true,
    sign_in_count: 2,
    has_student_profile: true,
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
    ...overrides,
  };
}

describe('Masari Auth Initialization, Routing Guards, Google Login & Sign-Out Tests', () => {
  it('holds native splash only while auth or preferences are initializing and prevents unauthorized route access', () => {
    assert.equal(
      shouldHoldNativeSplash({ authStatus: 'initializing', preferencesHydrated: true }),
      true,
    );
    assert.equal(
      shouldHoldNativeSplash({ authStatus: 'unauthenticated', preferencesHydrated: false }),
      true,
    );
    assert.equal(
      shouldHoldNativeSplash({ authStatus: 'unauthenticated', preferencesHydrated: true }),
      false,
    );
    assert.equal(
      shouldHoldNativeSplash({
        authStatus: 'unauthenticated',
        preferencesHydrated: true,
        fontsReady: false,
      }),
      true,
    );
    assert.equal(
      shouldHoldNativeSplash({
        authStatus: 'unauthenticated',
        preferencesHydrated: true,
        fontsReady: true,
      }),
      false,
    );

    // Unauthenticated routing: / -> /(auth)/login, /(app) blocked -> /(auth)/login, /(auth) allowed -> null
    assert.equal(
      resolveRouteRedirect({ authStatus: 'unauthenticated', zone: 'root_index' }),
      '/(auth)/login',
    );
    assert.equal(
      resolveRouteRedirect({ authStatus: 'unauthenticated', zone: 'app_group' }),
      '/(auth)/login',
    );
    assert.equal(
      resolveRouteRedirect({ authStatus: 'unauthenticated', zone: 'auth_group' }),
      null,
    );

    // Authenticated routing (completed profile): / -> /(app), /(auth) -> /(app), /(app) allowed -> null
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
        zone: 'auth_group',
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

    // Init error never redirects into /(app)
    assert.equal(
      resolveRouteRedirect({ authStatus: 'init_error', zone: 'root_index' }),
      null,
    );
    assert.equal(
      resolveRouteRedirect({ authStatus: 'init_error', zone: 'app_group' }),
      null,
    );
  });

  it('routes unauthenticated startup cleanly to login when no Firebase session exists', async () => {
    const tokenStorage = createMockTokenStorage();
    const authAdapter: AuthProviderAdapter = {
      initialize: () => ({ status: 'ready' }),
      subscribeAuthState(onUser) {
        onUser(null);
        return () => undefined;
      },
      signInWithGoogleTokens: async () => {
        throw new Error('not called');
      },
      signOut: async () => undefined,
      getCurrentUser: () => null,
    };
    const backendAdapter: BackendSessionSyncAdapter = {
      isConfigured: () => true,
      bootstrapGoogleSession: async () => createMockBackendSession(),
      revokeSession: async () => ({}),
    };

    const controller = new MasariAuthController({
      authAdapter,
      backendAdapter,
      tokenStorage,
    });
    assert.equal(controller.getSnapshot().status, 'initializing');

    await controller.startInitialization();
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(
      resolveRouteRedirect({ authStatus: controller.getSnapshot().status, zone: 'root_index' }),
      '/(auth)/login',
    );
  });

  it('restores returning authenticated user session, syncs backend locale, and routes directly to /(app)', async () => {
    const tokenStorage = createMockTokenStorage();
    let resolvedLang: AppLanguage = 'en';
    const returningUser: MinimalFirebaseUser = {
      uid: 'firebase-uid-returning',
      emailVerified: true,
      providerData: [{ providerId: 'google.com' }],
      getIdToken: async () => 'valid-restored-firebase-jwt',
    };

    const authAdapter: AuthProviderAdapter = {
      initialize: () => ({ status: 'ready' }),
      subscribeAuthState(onUser) {
        onUser(returningUser);
        return () => undefined;
      },
      signInWithGoogleTokens: async () => returningUser,
      signOut: async () => undefined,
      getCurrentUser: () => returningUser,
    };
    const backendAdapter: BackendSessionSyncAdapter = {
      isConfigured: () => true,
      bootstrapGoogleSession: async (token) => {
        assert.equal(token, 'valid-restored-firebase-jwt');
        return createMockBackendSession({
          user_id: 'firebase-uid-returning',
          app_language: 'ar',
        });
      },
      revokeSession: async () => ({}),
    };

    const controller = new MasariAuthController({
      authAdapter,
      backendAdapter,
      tokenStorage,
      onBackendLanguageResolved: (lang) => {
        resolvedLang = lang;
      },
    });

    await controller.startInitialization();
    const snap = controller.getSnapshot();
    assert.equal(snap.status, 'authenticated');
    assert.equal(snap.session?.uid, 'firebase-uid-returning');
    assert.equal(snap.session?.backendSynced, true);
    assert.equal(tokenStorage.current(), 'valid-restored-firebase-jwt');
    assert.equal(resolvedLang, 'ar');
    assert.equal(
      resolveRouteRedirect({
        authStatus: snap.status,
        zone: 'root_index',
        onboardingCompleted: snap.session?.onboardingCompleted,
      }),
      '/(app)',
    );
  });

  it('surfaces recoverable init_error on startup failure instead of authenticating and allows reset to login', async () => {
    const tokenStorage = createMockTokenStorage();
    const authAdapter: AuthProviderAdapter = {
      initialize: () => ({ status: 'error', message: 'Keychain locked' }),
      subscribeAuthState: () => () => undefined,
      signInWithGoogleTokens: async () => {
        throw new Error('not called');
      },
      signOut: async () => undefined,
      getCurrentUser: () => null,
    };
    const backendAdapter: BackendSessionSyncAdapter = {
      isConfigured: () => false,
      bootstrapGoogleSession: async () => createMockBackendSession(),
      revokeSession: async () => ({}),
    };

    const controller = new MasariAuthController({
      authAdapter,
      backendAdapter,
      tokenStorage,
    });
    await controller.startInitialization();
    assert.equal(controller.getSnapshot().status, 'init_error');
    assert.equal(controller.getSnapshot().initErrorMessage, 'Something went wrong. Please try again in a moment.');
    assert.equal(controller.getSnapshot().session, null);

    await controller.resetCorruptedSessionToLogin();
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.ok(tokenStorage.clearedCount() >= 1);
  });

  it('completes Google sign-in, blocks duplicate taps, and signs out cleanly back to /(auth)/login', async () => {
    const tokenStorage = createMockTokenStorage();
    let firebaseSignInCalls = 0;
    let firebaseSignOutCalls = 0;
    let backendRevokeCalls = 0;

    let releaseSignIn!: () => void;
    const gatePromise = new Promise<void>((resolve) => {
      releaseSignIn = resolve;
    });

    const signedInUser: MinimalFirebaseUser = {
      uid: 'firebase-uid-new',
      emailVerified: true,
      providerData: [{ providerId: 'google.com' }],
      getIdToken: async () => 'fresh-google-firebase-jwt',
    };

    const authAdapter: AuthProviderAdapter = {
      initialize: () => ({ status: 'ready' }),
      subscribeAuthState(onUser) {
        onUser(null);
        return () => undefined;
      },
      async signInWithGoogleTokens() {
        firebaseSignInCalls += 1;
        await gatePromise;
        return signedInUser;
      },
      async signOut() {
        firebaseSignOutCalls += 1;
      },
      getCurrentUser: () => null,
    };

    const backendAdapter: BackendSessionSyncAdapter = {
      isConfigured: () => true,
      bootstrapGoogleSession: async () =>
        createMockBackendSession({ user_id: 'firebase-uid-new', is_new_user: true, is_admin: true }),
      revokeSession: async (token) => {
        assert.equal(token, 'fresh-google-firebase-jwt');
        backendRevokeCalls += 1;
        return {};
      },
    };

    const controller = new MasariAuthController({
      authAdapter,
      backendAdapter,
      tokenStorage,
    });
    await controller.startInitialization();

    // Tap 1 starts sign-in; Tap 2 while in-flight is ignored
    const firstTap = controller.completeGoogleSignIn({
      idToken: 'google-oidc-id-token',
      accessToken: 'google-access-token',
    });
    assert.equal(controller.getSnapshot().isSigningIn, true);
    const duplicateTap = await controller.completeGoogleSignIn({
      idToken: 'google-oidc-id-token',
    });
    assert.equal(duplicateTap, false);

    releaseSignIn();
    const firstTapResult = await firstTap;
    assert.equal(firstTapResult, true);
    assert.equal(firebaseSignInCalls, 1);
    assert.equal(controller.getSnapshot().session?.isAdmin, true);
    assert.equal(controller.getSnapshot().status, 'authenticated');
    assert.equal(
      resolveRouteRedirect({
        authStatus: controller.getSnapshot().status,
        zone: 'auth_group',
        onboardingCompleted: controller.getSnapshot().session?.onboardingCompleted,
      }),
      '/(app)',
    );

    // Sign-out revokes backend session, signs out Firebase, clears SecureStore, and redirects /(app) -> /(auth)/login
    await controller.signOut();
    assert.equal(backendRevokeCalls, 1);
    assert.equal(firebaseSignOutCalls, 1);
    assert.equal(tokenStorage.current(), null);
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(
      resolveRouteRedirect({ authStatus: controller.getSnapshot().status, zone: 'app_group' }),
      '/(auth)/login',
    );
  });

  it('handles user OAuth cancellation, missing configuration, network failures, and revoked backend sessions safely', async () => {
    const tokenStorage = createMockTokenStorage();
    let shouldFailNetwork = true;

    const authAdapter: AuthProviderAdapter = {
      initialize: () => ({ status: 'unconfigured' }),
      subscribeAuthState: () => () => undefined,
      async signInWithGoogleTokens() {
        if (shouldFailNetwork) {
          const netErr = Object.assign(new Error('Network offline'), {
            code: 'auth/network-request-failed',
          });
          throw netErr;
        }
        return {
          uid: 'uid-revoked',
          emailVerified: true,
          getIdToken: async () => 'revoked-jwt',
        };
      },
      signOut: async () => undefined,
      getCurrentUser: () => null,
    };

    const backendAdapter: BackendSessionSyncAdapter = {
      isConfigured: () => true,
      async bootstrapGoogleSession() {
        throw Object.assign(new Error('Session revoked'), { status: 401, code: 'unauthorized' });
      },
      revokeSession: async () => ({}),
    };

    const controller = new MasariAuthController({
      authAdapter,
      backendAdapter,
      tokenStorage,
    });
    await controller.startInitialization();

    // 1. Missing configuration error
    controller.reportMissingConfiguration();
    assert.equal(controller.getSnapshot().actionError?.code, 'configuration_missing');

    // 2. User cancellation clears signing-in state without displaying an error banner
    controller.handleUserCancelledSignIn();
    assert.equal(controller.getSnapshot().isSigningIn, false);
    assert.equal(controller.getSnapshot().actionError, null);

    // 3. Network failure during sign-in
    const netResult = await controller.completeGoogleSignIn({ idToken: 'tok-1' });
    assert.equal(netResult, false);
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(controller.getSnapshot().actionError?.code, 'network_error');

    // 4. Backend 401 rejection surfaces invalid/expired token, clears token storage, and keeps user unauthenticated
    shouldFailNetwork = false;
    const rejectedResult = await controller.completeGoogleSignIn({ idToken: 'tok-2' });
    assert.equal(rejectedResult, false);
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(controller.getSnapshot().actionError?.code, 'token_invalid_or_expired');
    assert.equal(
      controller.getSnapshot().actionError?.messageKey,
      'auth.invalidOrExpiredTokenError',
    );
    assert.equal(tokenStorage.current(), null);
  });

  it('enforces refined native splash proportions, responsive login mascot scale, Inter/Arabic typography, and single Google CTA', () => {
    // 1. Splash screen transparent-margin-aware dimensions (140dp canvas -> 102x114dp visible logo on #FFFFFF)
    const appJsonRaw = fs.readFileSync(
      path.resolve(import.meta.dirname, '..', 'app.json'),
      'utf8',
    );
    const appJson = JSON.parse(appJsonRaw) as {
      expo: { plugins: Array<string | [string, Record<string, unknown>]> };
    };
    const splashPlugin = appJson.expo.plugins.find(
      (entry): entry is [string, Record<string, unknown>] =>
        Array.isArray(entry) && entry[0] === 'expo-splash-screen',
    );
    assert.ok(splashPlugin, 'expo-splash-screen plugin must remain configured');
    assert.equal(splashPlugin[1].backgroundColor, '#FFFFFF');
    assert.equal(splashPlugin[1].imageWidth, MASARI_LOGO_ASSET_METRICS.splashConfiguredWidthDp);

    const splashVisible = computeVisibleLogoDimensions(
      MASARI_LOGO_ASSET_METRICS.splashConfiguredWidthDp,
    );
    assert.equal(splashVisible.visibleWidthDp, 102);
    assert.equal(splashVisible.visibleHeightDp, 114);

    // 2. Responsive login mascot dimensions stay restrained across phone & tablet viewports
    const smallAndroid = computeLoginMascotSize({ width: 320, height: 640 });
    const compactPhone = computeLoginMascotSize({ width: 360, height: 720 });
    const standardPhone = computeLoginMascotSize({ width: 393, height: 873 });
    const proMaxOrTablet = computeLoginMascotSize({ width: 768, height: 1024 });

    assert.equal(smallAndroid, 136);
    assert.equal(compactPhone, 150);
    assert.equal(standardPhone, 164);
    assert.equal(proMaxOrTablet, 176);
    assert.ok(proMaxOrTablet <= 180, 'Login mascot must never dominate the screen');

    assert.equal(loginScreenPalette.background, masariColors.background);
    assert.equal(loginScreenPalette.primaryGreen, masariColors.primary);
    assert.ok(
      LOGIN_BUTTON_METRICS.minHeightDp >= 52 && LOGIN_BUTTON_METRICS.minHeightDp <= 56,
    );
    assert.ok(
      LOGIN_BUTTON_METRICS.borderRadiusDp >= 10 && LOGIN_BUTTON_METRICS.borderRadiusDp <= 16,
      'Button must have rounded corners without an overly pill-shaped 999 radius',
    );

    // 4. Typography: bundled Inter weights for English LTR, native shaping for Arabic RTL
    assert.equal(resolveSansFontFamily('400', false), 'Inter_400Regular');
    assert.equal(resolveSansFontFamily('500', false), 'Inter_500Medium');
    assert.equal(resolveSansFontFamily('600', false), 'Inter_600SemiBold');
    assert.equal(resolveSansFontFamily('700', false), 'Inter_700Bold');
    assert.equal(resolveSansFontFamily('700', true), undefined);

    // 5. Login screen source keeps strictly one authentication button (GoogleSignInButton) and zero invented URLs
    const loginScreenSource = fs.readFileSync(
      path.resolve(import.meta.dirname, '..', 'app', '(auth)', 'login.tsx'),
      'utf8',
    );
    assert.ok(loginScreenSource.includes('<GoogleSignInButton'));
    assert.ok(!loginScreenSource.includes('TextInput'));
    assert.ok(!loginScreenSource.includes('Apple'));
    assert.ok(!loginScreenSource.includes('https://'));
  });

  it('validates Google OAuth native client plans, reversed redirect URIs, and rejects invalid redirect URIs', () => {
    // 1. Missing Firebase configuration
    const missingFirebase = loadPublicConfig({
      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID:
        '761757836184-561u5ilc0ni4134g4f219j7thqi30cfp.apps.googleusercontent.com',
    });
    const r1 = resolveGoogleOAuthPlan({ platform: 'android', config: missingFirebase });
    assert.equal(r1.ok, false);
    if (!r1.ok) {
      assert.equal(r1.code, 'missing_firebase_config');
    }

    // 2. Missing platform OAuth configuration (Web client ID must not masquerade as Android client ID)
    const missingAndroidOAuth = loadPublicConfig({
      EXPO_PUBLIC_FIREBASE_API_KEY: 'public-api-key',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'gen-lang-client-07927116-97820',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:761757836184:web:1fd983b9bdae9f53b941ed',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:
        '761757836184-379tf6luan9tjm4jcv3935f1ubtkhj6r.apps.googleusercontent.com',
    });
    const r2 = resolveGoogleOAuthPlan({ platform: 'android', config: missingAndroidOAuth });
    assert.equal(r2.ok, false);
    if (!r2.ok) {
      assert.equal(r2.code, 'missing_oauth_config');
    }

    // 3. Valid Android & iOS reversed client ID redirect URIs + app.json scheme registration
    const validCfg = loadPublicConfig({
      EXPO_PUBLIC_API_BASE_URL: 'https://career-compass-uae-api-vz6ypnlarq-ue.a.run.app',
      EXPO_PUBLIC_FIREBASE_API_KEY: 'public-api-key',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'gen-lang-client-07927116-97820',
      EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '761757836184',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:761757836184:web:1fd983b9bdae9f53b941ed',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:
        '761757836184-379tf6luan9tjm4jcv3935f1ubtkhj6r.apps.googleusercontent.com',
      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID:
        '761757836184-561u5ilc0ni4134g4f219j7thqi30cfp.apps.googleusercontent.com',
      EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID:
        '761757836184-4unah6hchnpqot83gp0vlqllr0qi7rm0.apps.googleusercontent.com',
    });

    const androidPlan = resolveGoogleOAuthPlan({ platform: 'android', config: validCfg });
    assert.equal(androidPlan.ok, true);
    if (androidPlan.ok) {
      assert.equal(
        androidPlan.plan.redirectUri,
        'com.googleusercontent.apps.761757836184-561u5ilc0ni4134g4f219j7thqi30cfp:/oauthredirect',
      );
      assert.equal(androidPlan.plan.projectNumber, '761757836184');
      assert.equal(
        redirectSystemPath({ path: androidPlan.plan.redirectUri, initial: false }),
        null,
      );
      assert.equal(
        redirectSystemPath({ path: androidPlan.plan.redirectUri, initial: true }),
        '/(auth)/login',
      );
    }
    assert.equal(
      redirectSystemPath({ path: '/(app)', initial: false }),
      '/(app)',
    );

    const iosPlan = resolveGoogleOAuthPlan({ platform: 'ios', config: validCfg });
    assert.equal(iosPlan.ok, true);
    if (iosPlan.ok) {
      assert.equal(
        iosPlan.plan.redirectUri,
        'com.googleusercontent.apps.761757836184-4unah6hchnpqot83gp0vlqllr0qi7rm0:/oauthredirect',
      );
    }

    const appJson = JSON.parse(
      fs.readFileSync(path.resolve(import.meta.dirname, '..', 'app.json'), 'utf8'),
    ) as { expo: { scheme: string[] } };
    assert.ok(
      appJson.expo.scheme.includes(
        'com.googleusercontent.apps.761757836184-561u5ilc0ni4134g4f219j7thqi30cfp',
      ),
    );
    assert.ok(
      appJson.expo.scheme.includes(
        'com.googleusercontent.apps.761757836184-4unah6hchnpqot83gp0vlqllr0qi7rm0',
      ),
    );

    // 4. Invalid redirect URIs (HTTP/WebView, Expo proxy, or mismatched client scheme) are rejected
    for (const badUri of [
      'https://auth.expo.io/@masari/masari',
      'exp://127.0.0.1:8081/--/oauthredirect',
      'com.googleusercontent.apps.999999-wrong:/oauthredirect',
    ]) {
      const invalidPlan = resolveGoogleOAuthPlan({
        platform: 'android',
        config: validCfg,
        overrideRedirectUri: badUri,
      });
      assert.equal(invalidPlan.ok, false);
      if (!invalidPlan.ok) {
        assert.equal(invalidPlan.code, 'invalid_redirect_uri');
      }
    }
  });

  it('keeps Firebase-authenticated session recoverable on backend failure, retries without duplicate OAuth, and handles disabled/malformed/offline-logout cases', async () => {
    const tokenStorage = createMockTokenStorage();
    let signInCredentialCalls = 0;
    let idTokenCounter = 0;
    let backendAttempt = 0;

    const liveUser: MinimalFirebaseUser = {
      uid: 'firebase-uid-student-42',
      emailVerified: true,
      providerData: [{ providerId: 'google.com' }],
      async getIdToken() {
        idTokenCounter += 1;
        return `firebase-id-token-v${idTokenCounter}`;
      },
    };

    const authAdapter: AuthProviderAdapter = {
      initialize: () => ({ status: 'ready' }),
      subscribeAuthState(onUser) {
        onUser(null);
        return () => undefined;
      },
      async signInWithGoogleTokens(tokens) {
        assert.equal(tokens.idToken, 'google-oidc-jwt');
        assert.equal(tokens.accessToken, 'google-access-tok');
        signInCredentialCalls += 1;
        return liveUser;
      },
      signOut: async () => undefined,
      getCurrentUser: () => liveUser,
    };

    const backendAdapter: BackendSessionSyncAdapter = {
      isConfigured: () => true,
      async bootstrapGoogleSession(idToken, appLanguage) {
        backendAttempt += 1;
        assert.equal(appLanguage, 'ar');
        if (backendAttempt === 1) {
          // Attempt 1: Backend 503 unavailable -> recoverable!
          throw Object.assign(new Error('Service temporarily unavailable'), {
            status: 503,
            code: 'service_unavailable',
          });
        }
        if (backendAttempt === 2) {
          // Attempt 2: Malformed backend payload -> rejected by runtime Zod schema, still recoverable!
          return { invalid_payload: true } as unknown as BackendGoogleSessionResponse;
        }
        // Attempt 3: Valid new user without student profile yet
        assert.equal(idToken, 'firebase-id-token-v3');
        return createMockBackendSession({
          user_id: 'firebase-uid-student-42',
          is_new_user: true,
          has_student_profile: false,
          app_language: 'ar',
        });
      },
      async revokeSession() {
        // Simulate offline failure during logout — local credentials must still be wiped!
        throw Object.assign(new Error('Offline during logout'), {
          status: 0,
          code: 'network_error',
        });
      },
    };

    const controller = new MasariAuthController({
      authAdapter,
      backendAdapter,
      tokenStorage,
      getAppLanguage: () => 'ar',
    });
    await controller.startInitialization();

    controller.reportMissingConfiguration();
    const missingConfigKey = controller.getSnapshot().actionError?.messageKey;
    controller.reportOAuthFailure('developer_error');
    assert.equal(controller.getSnapshot().actionError?.messageKey, 'auth.googleClientMismatchError');
    assert.notEqual(controller.getSnapshot().actionError?.messageKey, missingConfigKey);

    for (const code of ['invalid_redirect_uri', 'custom_scheme_disabled']) {
      controller.reportOAuthFailure(code);
      assert.equal(controller.getSnapshot().actionError?.code, code);
      assert.equal(controller.getSnapshot().actionError?.fallbackMessage, 'تعذّر إكمال الطلب الآن. يُرجى المحاولة بعد قليل.');
    }

    // Attempt 1: Firebase succeeds, backend 503 fails -> user stays unauthenticated, retry is armed!
    const attempt1 = await controller.completeGoogleSignIn({
      idToken: 'google-oidc-jwt',
      accessToken: 'google-access-tok',
    });
    assert.equal(attempt1, false);
    assert.equal(signInCredentialCalls, 1);
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(controller.getSnapshot().canRetryBackendSync, true);
    assert.equal(controller.getSnapshot().actionError?.code, 'backend_unavailable');
    assert.equal(
      resolveRouteRedirect({ authStatus: controller.getSnapshot().status, zone: 'app_group' }),
      '/(auth)/login',
    );

    // Attempt 2: Retry backend session (malformed response blocked!) — zero extra Google OAuth calls
    const attempt2 = await controller.retryBackendSession();
    assert.equal(attempt2, false);
    assert.equal(signInCredentialCalls, 1);
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(controller.getSnapshot().canRetryBackendSync, true);
    assert.equal(controller.getSnapshot().actionError?.code, 'malformed_response');

    // Schema validator also rejects mismatched UID binding
    assert.throws(
      () =>
        validateBackendGoogleSessionResponse(
          createMockBackendSession({ user_id: 'wrong-uid' }),
          'firebase-uid-student-42',
        ),
      MalformedBackendSessionError,
    );

    // Attempt 3: Retry backend session succeeds with refreshed token v3 and has_student_profile=false
    const attempt3 = await controller.retryBackendSession();
    assert.equal(attempt3, true);
    assert.equal(signInCredentialCalls, 1);
    assert.equal(controller.getSnapshot().status, 'authenticated');
    assert.equal(controller.getSnapshot().canRetryBackendSync, false);
    assert.equal(controller.getSnapshot().session?.isNewUser, true);
    assert.equal(controller.getSnapshot().session?.hasStudentProfile, false);
    assert.equal(tokenStorage.current(), 'firebase-id-token-v3');

    // Offline backend failure during signOut still wipes local SecureStore credentials cleanly
    await controller.signOut();
    assert.equal(controller.getSnapshot().status, 'unauthenticated');
    assert.equal(tokenStorage.current(), null);

    // Disabled user (HTTP 403 / user-disabled) is non-recoverable and wipes session immediately
    const disabledController = new MasariAuthController({
      authAdapter,
      backendAdapter: {
        isConfigured: () => true,
        async bootstrapGoogleSession() {
          throw Object.assign(new Error('User disabled'), { status: 403, code: 'forbidden' });
        },
        revokeSession: async () => ({}),
      },
      tokenStorage,
    });
    await disabledController.startInitialization();
    const disabledRes = await disabledController.completeGoogleSignIn({
      idToken: 'google-oidc-jwt',
      accessToken: 'google-access-tok',
    });
    assert.equal(disabledRes, false);
    assert.equal(disabledController.getSnapshot().canRetryBackendSync, false);
    assert.equal(disabledController.getSnapshot().actionError?.code, 'user_disabled');
    assert.equal(tokenStorage.current(), null);
  });

  it('verifies all 8 dev-only backend & auth diagnostics without calling protected session routes unauthenticated', async () => {
    const validCfg = loadPublicConfig({
      EXPO_PUBLIC_API_BASE_URL: 'https://career-compass-uae-api-vz6ypnlarq-ue.a.run.app',
      EXPO_PUBLIC_APP_ENV: 'production',
      EXPO_PUBLIC_FIREBASE_API_KEY: 'public-api-key',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'gen-lang-client-07927116-97820',
      EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '761757836184',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:761757836184:web:1fd983b9bdae9f53b941ed',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:
        '761757836184-379tf6luan9tjm4jcv3935f1ubtkhj6r.apps.googleusercontent.com',
      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID:
        '761757836184-561u5ilc0ni4134g4f219j7thqi30cfp.apps.googleusercontent.com',
    });

    // 1. Production mode with isDev=false skips network probes entirely
    let prodFetchCount = 0;
    const prodReport = await runDevAuthAndBackendDiagnostics({
      isDev: false,
      config: validCfg,
      fetchImpl: (async () => {
        prodFetchCount += 1;
        return new Response('{}');
      }) as typeof fetch,
    });
    assert.equal(prodReport.skippedInProduction, true);
    assert.equal(prodFetchCount, 0);

    // 2. Development mode verifies all 8 checks and never calls POST /api/v1/auth/google/session
    const calledUrls: string[] = [];
    const devReport = await runDevAuthAndBackendDiagnostics({
      isDev: true,
      platform: 'android',
      config: { ...validCfg, appEnv: 'development' },
      registeredSchemes: [
        'masari',
        'com.googleusercontent.apps.761757836184-561u5ilc0ni4134g4f219j7thqi30cfp',
      ],
      fetchImpl: (async (input: RequestInfo | URL) => {
        const url = String(input);
        calledUrls.push(url);
        assert.ok(
          !url.endsWith('/api/v1/auth/google/session'),
          'Diagnostics must never call protected /api/v1/auth/google/session without a token',
        );
        if (url.endsWith('/api/v1/health')) {
          return new Response(JSON.stringify({ ok: true, backend: 'vertex' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
        if (url.endsWith('/api/v1/health/ready')) {
          return new Response(
            JSON.stringify({
              ready_for_production_traffic: true,
              checks: { authentication_configured: true },
              production_blockers: [],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        if (url.endsWith('/api/v1/openapi.json')) {
          return new Response(
            JSON.stringify({
              paths: {
                '/api/v1/auth/google/session': { post: {} },
                '/api/v1/auth/revoke': { post: {} },
              },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response('Not found', { status: 404 });
      }) as typeof fetch,
    });

    assert.equal(devReport.allPassed, true);
    assert.deepEqual(devReport.checks, {
      apiBaseUrlConfigured: true,
      backendReachable: true,
      healthEndpointResponds: true,
      authEndpointExists: true,
      firebaseConfigured: true,
      googleOAuthConfigured: true,
      redirectUriConfigured: true,
      firebaseProjectMatchesBackend: true,
    });
    assert.equal(calledUrls.length, 3);
    assert.ok(!JSON.stringify(devReport).includes('public-api-key'));
  });

  it('records sanitized auth diagnostic stages, strips secrets, and differentiates all 7 auth failure categories', async () => {
    clearAuthStageEvents();

    // 1. Secret & token redaction verification (OAuth codes, PKCE verifiers, JWTs, Google access tokens, API keys, emails)
    const sensitiveRaw =
      'Callback code=4/0AeaYSHSecretAuthCode&code_verifier=pkce_secret_123 Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1MTIzNDU2Nzg5In0.c2lnbmF0dXJlMTIz ya29.a0AfH6SMBxSecret key=AIzaSyDummySecretKey1234567890 student@uaeu.ac.ae';
    const redacted = redactLogString(sensitiveRaw);
    assert.ok(!redacted.includes('4/0AeaYSHSecretAuthCode'));
    assert.ok(!redacted.includes('pkce_secret_123'));
    assert.ok(!redacted.includes('eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9'));
    assert.ok(!redacted.includes('ya29.a0AfH6SMBxSecret'));
    assert.ok(!redacted.includes('AIzaSyDummySecretKey1234567890'));
    assert.ok(!redacted.includes('student@uaeu.ac.ae'));

    recordAuthDiagnosticStage('GOOGLE_OAUTH_STARTED', { platform: 'android' });
    recordAuthDiagnosticStage('GOOGLE_OAUTH_CANCELLED', { platform: 'android', errorCode: 'cancel' });
    recordAuthDiagnosticStage('GOOGLE_OAUTH_FAILED', {
      platform: 'android',
      errorCode: 'oauth_error',
      sanitizedMessage: sensitiveRaw,
    });
    recordAuthDiagnosticStage('GOOGLE_OAUTH_CALLBACK_RECEIVED', { platform: 'android' });

    const tokenStorage = createMockTokenStorage();
    let failFirebase = true;
    let backendMode: '503' | '422' | '500' | '201' = '503';

    const liveUser: MinimalFirebaseUser = {
      uid: 'uid-stage-test',
      emailVerified: true,
      getIdToken: async () => 'sanitized-test-token',
    };

    const controller = new MasariAuthController({
      authAdapter: {
        initialize: () => ({ status: 'ready' }),
        subscribeAuthState(onUser) {
          onUser(null);
          return () => undefined;
        },
        async signInWithGoogleTokens() {
          if (failFirebase) {
            throw Object.assign(new Error('Invalid Google credential'), {
              code: 'auth/invalid-credential',
            });
          }
          return liveUser;
        },
        signOut: async () => undefined,
        getCurrentUser: () => (failFirebase ? null : liveUser),
      },
      backendAdapter: {
        isConfigured: () => true,
        async bootstrapGoogleSession() {
          if (backendMode === '503') {
            throw Object.assign(new Error('Firebase authentication is temporarily unavailable.'), {
              status: 503,
              code: 'service_unavailable',
            });
          }
          if (backendMode === '422') {
            throw Object.assign(new Error('Invalid app_language'), {
              status: 422,
              code: 'validation_error',
            });
          }
          if (backendMode === '500') {
            throw Object.assign(new Error('Internal database error'), {
              status: 500,
              code: 'internal_error',
            });
          }
          return createMockBackendSession({ user_id: 'uid-stage-test', is_new_user: true });
        },
        revokeSession: async () => ({}),
      },
      tokenStorage,
    });
    await controller.startInitialization();

    // Category A: Google OAuth failure
    controller.reportOAuthFailure('oauth_error');
    assert.equal(controller.getSnapshot().actionError?.code, 'google_oauth_failed');
    assert.equal(controller.getSnapshot().actionError?.messageKey, 'auth.googleOAuthError');

    // Category B: User cancellation
    controller.handleUserCancelledSignIn();
    assert.equal(controller.getSnapshot().actionError, null);

    // Category C: Firebase authentication failure (NOT reported as backend unavailable!)
    await controller.completeGoogleSignIn({ idToken: 'oidc-jwt' });
    assert.equal(controller.getSnapshot().actionError?.code, 'firebase_auth_failed');
    assert.equal(controller.getSnapshot().actionError?.messageKey, 'auth.firebaseAuthError');
    assert.equal(controller.getSnapshot().canRetryBackendSync, false);

    // Category D: Backend 503 unavailable (Firebase preserved for retry!)
    failFirebase = false;
    await controller.completeGoogleSignIn({ idToken: 'oidc-jwt' });
    assert.equal(controller.getSnapshot().actionError?.code, 'backend_unavailable');
    assert.equal(controller.getSnapshot().actionError?.messageKey, 'auth.backendUnavailableError');
    assert.equal(controller.getSnapshot().canRetryBackendSync, true);

    // Category E: Backend 422 validation failure (distinct from 503 unavailable!)
    backendMode = '422';
    await controller.retryBackendSession();
    assert.equal(controller.getSnapshot().actionError?.code, 'validation_error');
    assert.equal(controller.getSnapshot().actionError?.messageKey, 'auth.backendValidationError');
    assert.equal(controller.getSnapshot().canRetryBackendSync, true);

    // Category F: Unexpected 500 server error (distinct from 503 unavailable!)
    backendMode = '500';
    await controller.retryBackendSession();
    assert.equal(controller.getSnapshot().actionError?.code, 'server_error');
    assert.equal(controller.getSnapshot().actionError?.messageKey, 'auth.unexpectedServerError');
    assert.equal(controller.getSnapshot().canRetryBackendSync, true);

    // Recovery: Backend 201 succeeds on retry without re-running Google OAuth!
    backendMode = '201';
    const recovered = await controller.retryBackendSession();
    assert.equal(recovered, true);
    assert.equal(controller.getSnapshot().status, 'authenticated');

    // Verify all 11 required diagnostic stages were recorded with zero leaked secrets
    const events = getRecentAuthStageEvents();
    const recordedStages = new Set(events.map((e) => e.stage));
    for (const expectedStage of [
      'GOOGLE_OAUTH_STARTED',
      'GOOGLE_OAUTH_CALLBACK_RECEIVED',
      'GOOGLE_OAUTH_CANCELLED',
      'GOOGLE_OAUTH_FAILED',
      'FIREBASE_CREDENTIAL_CREATED',
      'FIREBASE_SIGN_IN_SUCCEEDED',
      'FIREBASE_ID_TOKEN_RETRIEVED',
      'BACKEND_SESSION_REQUEST_STARTED',
      'BACKEND_SESSION_FAILED',
      'BACKEND_SESSION_SUCCEEDED',
      'AUTHENTICATION_COMPLETED',
    ] as const) {
      assert.ok(recordedStages.has(expectedStage), `Expected diagnostic stage ${expectedStage}`);
    }
    const serializedEvents = JSON.stringify(events);
    assert.ok(!serializedEvents.includes('4/0AeaYSHSecretAuthCode'));
    assert.ok(!serializedEvents.includes('sanitized-test-token'));
    assert.ok(!serializedEvents.includes('oidc-jwt'));
  });
});
