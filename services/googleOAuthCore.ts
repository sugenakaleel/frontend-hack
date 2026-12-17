import {
  isFirebaseClientConfigured,
  isValidGoogleOAuthClientId,
  type PublicAppConfig,
} from '../config/env.ts';

const GOOGLE_CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';

export interface ResolvedGoogleOAuthPlan {
  readonly clientId: string;
  readonly reversedScheme: string;
  readonly redirectUri: string;
  readonly projectNumber: string;
}

export type GoogleOAuthPlanValidation =
  | { readonly ok: true; readonly plan: ResolvedGoogleOAuthPlan }
  | {
      readonly ok: false;
      readonly code:
        | 'missing_firebase_config'
        | 'missing_oauth_config'
        | 'invalid_redirect_uri';
      readonly message: string;
    };

export function extractGoogleClientPrefix(clientId: string): string | null {
  const trimmed = clientId.trim();
  if (!isValidGoogleOAuthClientId(trimmed)) {
    return null;
  }
  return trimmed.slice(0, -GOOGLE_CLIENT_ID_SUFFIX.length);
}

export function extractGoogleProjectNumber(clientId: string): string | null {
  const prefix = extractGoogleClientPrefix(clientId);
  if (!prefix) {
    return null;
  }
  const dashIdx = prefix.indexOf('-');
  return dashIdx > 0 ? prefix.slice(0, dashIdx) : null;
}

export function buildReversedGoogleClientScheme(clientId: string): string | null {
  const prefix = extractGoogleClientPrefix(clientId);
  return prefix ? `com.googleusercontent.apps.${prefix}` : null;
}

export function buildNativeGoogleRedirectUri(clientId: string): string | null {
  const scheme = buildReversedGoogleClientScheme(clientId);
  return scheme ? `${scheme}:/oauthredirect` : null;
}

export function validateNativeGoogleRedirectUri(
  redirectUri: string,
  clientId: string,
): { readonly valid: true; readonly scheme: string } | { readonly valid: false; readonly reason: string } {
  const trimmedUri = redirectUri.trim();
  if (!trimmedUri) {
    return { valid: false, reason: 'Redirect URI is empty.' };
  }
  if (/^https?:\/\//i.test(trimmedUri) || /^exp:\/\//i.test(trimmedUri)) {
    return {
      valid: false,
      reason: 'Native Google OAuth must use a custom reversed client ID URI scheme, not HTTP(S) or Expo Go proxy.',
    };
  }
  const expectedScheme = buildReversedGoogleClientScheme(clientId);
  if (!expectedScheme) {
    return { valid: false, reason: 'Google OAuth client ID is malformed.' };
  }
  const expectedUri = `${expectedScheme}:/oauthredirect`;
  if (trimmedUri !== expectedUri) {
    return {
      valid: false,
      reason: 'Redirect URI does not match the reversed native Google OAuth client scheme.',
    };
  }
  return { valid: true, scheme: expectedScheme };
}

export function resolveGoogleOAuthPlan(params: {
  readonly platform: 'android' | 'ios' | string;
  readonly config: PublicAppConfig;
  readonly overrideRedirectUri?: string;
}): GoogleOAuthPlanValidation {
  const { platform, config, overrideRedirectUri } = params;
  if (!isFirebaseClientConfigured(config)) {
    return {
      ok: false,
      code: 'missing_firebase_config',
      message: 'Firebase public configuration is incomplete.',
    };
  }

  const rawClientId =
    platform === 'android'
      ? config.googleOAuth.androidClientId
      : platform === 'ios'
        ? config.googleOAuth.iosClientId
        : config.googleOAuth.webClientId;

  if (!isValidGoogleOAuthClientId(rawClientId)) {
    return {
      ok: false,
      code: 'missing_oauth_config',
      message: `Google OAuth client ID for platform "${platform}" is missing or invalid.`,
    };
  }

  const clientId = rawClientId.trim();
  const reversedScheme = buildReversedGoogleClientScheme(clientId);
  const defaultRedirectUri = buildNativeGoogleRedirectUri(clientId);
  const projectNumber = extractGoogleProjectNumber(clientId);

  if (!reversedScheme || !defaultRedirectUri || !projectNumber) {
    return {
      ok: false,
      code: 'missing_oauth_config',
      message: 'Unable to derive native Google OAuth redirect parameters.',
    };
  }

  const candidateRedirectUri = overrideRedirectUri ?? defaultRedirectUri;
  const validation = validateNativeGoogleRedirectUri(candidateRedirectUri, clientId);
  if (!validation.valid) {
    return {
      ok: false,
      code: 'invalid_redirect_uri',
      message: validation.reason,
    };
  }

  return {
    ok: true,
    plan: {
      clientId,
      reversedScheme,
      redirectUri: candidateRedirectUri,
      projectNumber,
    },
  };
}
