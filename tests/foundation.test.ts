import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isApiBaseUrlConfigured,
  isFirebaseClientConfigured,
  isGoogleOAuthClientConfigured,
  loadPublicConfig,
} from '../config/env.ts';
import {
  createSecureTokenRepository,
  sanitizeSecureStoreKey,
  type SecureKeyValueDriver,
} from '../services/securePersistenceCore.ts';
import { getThemeTokens } from '../styles/tokens.ts';
import { redactLogString } from '../utils/logger.ts';

function createInMemorySecureDriver(): {
  driver: SecureKeyValueDriver;
  dump: () => Map<string, string>;
} {
  const map = new Map<string, string>();
  return {
    driver: {
      async getItem(key: string): Promise<string | null> {
        assert.match(key, /^[A-Za-z0-9._-]+$/, `Invalid SecureStore key format: ${key}`);
        return map.get(key) ?? null;
      },
      async setItem(key: string, value: string): Promise<void> {
        assert.match(key, /^[A-Za-z0-9._-]+$/, `Invalid SecureStore key format: ${key}`);
        assert.ok(value.length <= 2048, 'Single SecureStore entry must stay <= 2048 chars');
        map.set(key, value);
      },
      async deleteItem(key: string): Promise<void> {
        assert.match(key, /^[A-Za-z0-9._-]+$/, `Invalid SecureStore key format: ${key}`);
        map.delete(key);
      },
    },
    dump: () => new Map(map),
  };
}

describe('Masari Foundation, Security & SecureStore Persistence Tests', () => {
  it('validates public config safely without hardcoding production URLs', () => {
    const emptyCfg = loadPublicConfig({});
    assert.equal(isApiBaseUrlConfigured(emptyCfg), false);
    assert.equal(isFirebaseClientConfigured(emptyCfg), false);
    assert.equal(isGoogleOAuthClientConfigured('android', emptyCfg), false);

    const placeholderCfg = loadPublicConfig({
      EXPO_PUBLIC_API_BASE_URL: 'https://api.example.invalid/',
    });
    assert.equal(isApiBaseUrlConfigured(placeholderCfg), false);

    const configured = loadPublicConfig({
      EXPO_PUBLIC_API_BASE_URL: 'https://service.run.app/',
      EXPO_PUBLIC_FIREBASE_API_KEY: 'public-api-key',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'masari-firebase-proj',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:123:web:abc',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '123-webabc.apps.googleusercontent.com',
      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: '123-andabc.apps.googleusercontent.com',
      EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: '123-iosabc.apps.googleusercontent.com',
    });
    assert.equal(configured.apiBaseUrl, 'https://service.run.app');
    assert.equal(isApiBaseUrlConfigured(configured), true);
    assert.equal(isFirebaseClientConfigured(configured), true);
    assert.equal(isGoogleOAuthClientConfigured('android', configured), true);
    assert.equal(isGoogleOAuthClientConfigured('ios', configured), true);

    // Web client ID alone must NOT falsely mark Android or iOS native OAuth as configured
    const webOnly = loadPublicConfig({
      EXPO_PUBLIC_FIREBASE_API_KEY: 'public-api-key',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'masari-firebase-proj',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:123:web:abc',
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '123-webabc.apps.googleusercontent.com',
    });
    assert.equal(isGoogleOAuthClientConfigured('android', webOnly), false);
    assert.equal(isGoogleOAuthClientConfigured('ios', webOnly), false);
  });

  it('provides Masari forest-green light and dark theme token sets', () => {
    const light = getThemeTokens('light');
    const dark = getThemeTokens('dark');
    assert.notEqual(light.colors.textPrimary, light.colors.background);
    assert.equal(light.colors.surface, '#FFFFFF');
    assert.equal(dark.scheme, 'dark');
    assert.notEqual(light.colors.background, dark.colors.background);
  });

  it('persists oversized Firebase session payloads in chunked SecureStore keys and wipes cleanly', async () => {
    const { driver, dump } = createInMemorySecureDriver();
    const repo = createSecureTokenRepository(driver);

    const firebaseColonKey = 'firebase:authUser:AIzaPublicKey:[DEFAULT]';
    const sanitized = sanitizeSecureStoreKey(firebaseColonKey);
    assert.match(sanitized, /^[A-Za-z0-9._-]+$/);

    const largeSessionPayload = JSON.stringify({
      uid: 'student-uid-1',
      stsTokenManager: {
        refreshToken: 'R'.repeat(1600),
        accessToken: 'A'.repeat(2600),
      },
    });
    assert.ok(largeSessionPayload.length > 4000);

    await repo.firebasePersistenceStorage.setItem(firebaseColonKey, largeSessionPayload);
    await repo.setAuthToken('eyJhbGciOiJSUzI1NiJ9.payload.signature');

    const restored = await repo.firebasePersistenceStorage.getItem(firebaseColonKey);
    assert.equal(restored, largeSessionPayload);
    assert.equal(await repo.getAuthToken(), 'eyJhbGciOiJSUzI1NiJ9.payload.signature');
    assert.ok(dump().size >= 4);

    await repo.clearAuthSession();
    assert.equal(await repo.getAuthToken(), null);
    assert.equal(await repo.firebasePersistenceStorage.getItem(firebaseColonKey), null);
    assert.equal(dump().size, 0);
  });

  it('redacts bearer tokens, JWTs, emails, and UAE phone numbers from log strings', () => {
    const raw =
      'Header Bearer secret_tok_123 jwt eyJhbGciOiJIUzI1NiJ9.eyJ1aWQiOiIxIn0.sig123456 email student@masari.ae phone +971 50 987 6543';
    const clean = redactLogString(raw);
    assert.ok(!clean.includes('secret_tok_123'));
    assert.ok(!clean.includes('eyJhbGciOiJIUzI1NiJ9'));
    assert.ok(!clean.includes('student@masari.ae'));
    assert.ok(!clean.includes('987 6543'));
  });
});
