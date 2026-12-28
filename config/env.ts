import { z } from 'zod';

const GOOGLE_OAUTH_CLIENT_ID_REGEX = /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i;

const PublicEnvSchema = z.object({
  apiBaseUrl: z.string().trim().default(''),
  apiTimeoutMs: z.coerce.number().int().min(1000).max(120000).default(20000),
  appEnv: z.enum(['development', 'staging', 'production']).default('development'),
  firebase: z.object({
    apiKey: z.string().trim().default(''),
    authDomain: z.string().trim().default(''),
    projectId: z.string().trim().default(''),
    storageBucket: z.string().trim().default(''),
    messagingSenderId: z.string().trim().default(''),
    appId: z.string().trim().default(''),
  }),
  googleOAuth: z.object({
    webClientId: z.string().trim().default(''),
    androidClientId: z.string().trim().default(''),
    iosClientId: z.string().trim().default(''),
  }),
});

export type PublicAppConfig = z.infer<typeof PublicEnvSchema>;

/**
 * Reads static `process.env.EXPO_PUBLIC_*` member expressions so Expo's Metro
 * Babel transform inlines `.env.local` values into native Hermes bundles while
 * remaining compatible with Node.js unit tests.
 */
function readBundledExpoPublicEnv(): Readonly<Record<string, string | undefined>> {
  return {
    EXPO_PUBLIC_API_BASE_URL:
      process.env.EXPO_OS === 'web' && process.env.EXPO_PUBLIC_SAME_ORIGIN_API === '1' && typeof location !== 'undefined'
        ? location.origin
        : process.env.EXPO_PUBLIC_API_BASE_URL,
    EXPO_PUBLIC_API_TIMEOUT_MS: process.env.EXPO_PUBLIC_API_TIMEOUT_MS,
    EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  };
}

/**
 * Reads only public EXPO_PUBLIC_* client variables.
 * Never hardcodes production Cloud Run URLs or embeds private server secrets.
 */
export function loadPublicConfig(
  rawEnv: Readonly<Record<string, string | undefined>> = readBundledExpoPublicEnv(),
): PublicAppConfig {
  const parsed = PublicEnvSchema.safeParse({
    apiBaseUrl: rawEnv.EXPO_PUBLIC_API_BASE_URL ?? '',
    apiTimeoutMs: rawEnv.EXPO_PUBLIC_API_TIMEOUT_MS ?? '20000',
    appEnv: rawEnv.EXPO_PUBLIC_APP_ENV ?? 'development',
    firebase: {
      apiKey: rawEnv.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
      authDomain: rawEnv.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
      projectId: rawEnv.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
      storageBucket: rawEnv.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
      messagingSenderId: rawEnv.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
      appId: rawEnv.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
    },
    googleOAuth: {
      webClientId: rawEnv.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
      androidClientId: rawEnv.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '',
      iosClientId: rawEnv.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
    },
  });

  if (!parsed.success) {
    return PublicEnvSchema.parse({ firebase: {}, googleOAuth: {} });
  }

  return {
    ...parsed.data,
    apiBaseUrl: parsed.data.apiBaseUrl.replace(/\/+$/, ''),
  };
}

export const publicConfig: PublicAppConfig = loadPublicConfig();

export function isApiBaseUrlConfigured(config: PublicAppConfig = publicConfig): boolean {
  return (
    config.apiBaseUrl.length > 0 &&
    !config.apiBaseUrl.includes('.invalid') &&
    (config.apiBaseUrl.startsWith('https://') ||
      (config.appEnv === 'development' && config.apiBaseUrl.startsWith('http://')))
  );
}

export function isFirebaseClientConfigured(config: PublicAppConfig = publicConfig): boolean {
  const { apiKey, projectId, appId } = config.firebase;
  return apiKey.length > 0 && projectId.length > 0 && appId.length > 0;
}

export function isFirebaseBrowserConfigured(config: PublicAppConfig = publicConfig): boolean {
  return isFirebaseClientConfigured(config) && config.firebase.authDomain.length > 0;
}

export function isValidGoogleOAuthClientId(clientId: string): boolean {
  return GOOGLE_OAUTH_CLIENT_ID_REGEX.test(clientId.trim());
}

/**
 * Checks whether the platform-specific native Google OAuth client ID is configured.
 * Native Android and iOS system-browser PKCE flows require their respective native
 * OAuth client IDs and must NOT silently substitute the Web client ID.
 */
export function isGoogleOAuthClientConfigured(
  platform: 'ios' | 'android' | string,
  config: PublicAppConfig = publicConfig,
): boolean {
  if (platform === 'web') {
    return isFirebaseBrowserConfigured(config);
  }
  if (!isFirebaseClientConfigured(config)) {
    return false;
  }
  const { webClientId, androidClientId, iosClientId } = config.googleOAuth;
  if (platform === 'android') {
    return isValidGoogleOAuthClientId(androidClientId);
  }
  if (platform === 'ios') {
    return isValidGoogleOAuthClientId(iosClientId);
  }
  return isValidGoogleOAuthClientId(webClientId);
}
