import {
  isFirebaseClientConfigured,
  isValidGoogleOAuthClientId,
  type PublicAppConfig,
} from '../config/env.ts';
import { recordAuthDiagnosticStage } from './authStageLogger.ts';
import type { GoogleOAuthTokens } from '../types/auth.ts';

export type NativeGoogleSignInOutcome =
  | { readonly type: 'success'; readonly tokens: GoogleOAuthTokens }
  | { readonly type: 'cancelled' }
  | {
      readonly type: 'unconfigured';
      readonly reason: 'missing_firebase_config' | 'missing_oauth_config';
    }
  | { readonly type: 'error'; readonly code: string; readonly message: string };

export interface NativeGoogleSignInSdkAdapter {
  configure(params: {
    webClientId: string;
    iosClientId?: string;
    scopes?: string[];
  }): void;
  hasPlayServices(params: { showPlayServicesUpdateDialog: boolean }): Promise<boolean>;
  signIn(): Promise<
    | {
        readonly type: 'success';
        readonly data: { readonly idToken: string | null };
      }
    | { readonly type: 'cancelled'; readonly data: null }
  >;
  getTokens(): Promise<{ readonly idToken: string; readonly accessToken: string }>;
  signOut(): Promise<null>;
}

export async function executeNativeGoogleSignInFlow(params: {
  readonly sdk: NativeGoogleSignInSdkAdapter;
  readonly config: PublicAppConfig;
  readonly platform: 'android' | 'ios' | string;
}): Promise<NativeGoogleSignInOutcome> {
  const { sdk, config, platform } = params;

  if (!isFirebaseClientConfigured(config)) {
    recordAuthDiagnosticStage('GOOGLE_OAUTH_FAILED', {
      platform,
      errorCode: 'missing_firebase_config',
      sanitizedMessage: 'Firebase client configuration is missing.',
    });
    return {
      type: 'unconfigured',
      reason: 'missing_firebase_config',
    };
  }

  const webClientId = config.googleOAuth.webClientId.trim();
  const iosClientId = config.googleOAuth.iosClientId.trim();

  if (
    !isValidGoogleOAuthClientId(webClientId) ||
    (platform === 'ios' && !isValidGoogleOAuthClientId(iosClientId))
  ) {
    recordAuthDiagnosticStage('GOOGLE_OAUTH_FAILED', {
      platform,
      errorCode: 'missing_oauth_config',
      sanitizedMessage:
        'Google OAuth webClientId (and iosClientId on iOS) is required for native Google Sign-In.',
    });
    return {
      type: 'unconfigured',
      reason: 'missing_oauth_config',
    };
  }

  try {
    sdk.configure({
      webClientId,
      ...(isValidGoogleOAuthClientId(iosClientId) ? { iosClientId } : {}),
      scopes: ['profile', 'email'],
    });

    if (platform === 'android') {
      const hasPlay = await sdk.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
      if (!hasPlay) {
        recordAuthDiagnosticStage('GOOGLE_OAUTH_FAILED', {
          platform,
          errorCode: 'play_services_unavailable',
        });
        return {
          type: 'error',
          code: 'play_services_unavailable',
          message: 'Google Play Services is required on Android to sign in with Google.',
        };
      }
    }

    recordAuthDiagnosticStage('GOOGLE_OAUTH_STARTED', { platform });
    const response = await sdk.signIn();

    if (response.type === 'cancelled') {
      recordAuthDiagnosticStage('GOOGLE_OAUTH_CANCELLED', {
        platform,
        errorCode: 'cancelled',
      });
      return { type: 'cancelled' };
    }

    let idToken = response.data.idToken ?? '';
    let accessToken: string | null = null;

    try {
      const extraTokens = await sdk.getTokens();
      if (!idToken && extraTokens.idToken) {
        idToken = extraTokens.idToken;
      }
      accessToken = extraTokens.accessToken || null;
    } catch {
      // idToken from signIn() response is sufficient for Firebase GoogleAuthProvider.credential(idToken)
    }

    if (!idToken || idToken.split('.').length !== 3) {
      recordAuthDiagnosticStage('GOOGLE_OAUTH_FAILED', {
        platform,
        errorCode: 'missing_id_token',
      });
      return {
        type: 'error',
        code: 'missing_id_token',
        message: 'Native Google Sign-In completed without returning an OIDC ID token.',
      };
    }

    recordAuthDiagnosticStage('GOOGLE_OAUTH_CALLBACK_RECEIVED', { platform });
    return {
      type: 'success',
      tokens: {
        idToken,
        accessToken,
      },
    };
  } catch (error) {
    const rawCode =
      typeof error === 'object' && error !== null
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    const rawMessage = error instanceof Error ? error.message : String(error ?? '');
    const upperCode = rawCode.toUpperCase();

    if (
      upperCode === 'SIGN_IN_CANCELLED' ||
      upperCode === '12501' ||
      upperCode === '-5' ||
      upperCode === 'IN_PROGRESS' ||
      /cancelled|canceled/i.test(rawMessage)
    ) {
      recordAuthDiagnosticStage('GOOGLE_OAUTH_CANCELLED', {
        platform,
        errorCode: rawCode || 'SIGN_IN_CANCELLED',
      });
      return { type: 'cancelled' };
    }

    if (
      upperCode === 'PLAY_SERVICES_NOT_AVAILABLE' ||
      /play[_\s-]?services/i.test(rawMessage)
    ) {
      recordAuthDiagnosticStage('GOOGLE_OAUTH_FAILED', {
        platform,
        errorCode: 'play_services_unavailable',
      });
      return {
        type: 'error',
        code: 'play_services_unavailable',
        message: 'Google Play Services is unavailable or out of date on this device.',
      };
    }

    if (upperCode === 'DEVELOPER_ERROR' || upperCode === '10') {
      recordAuthDiagnosticStage('GOOGLE_OAUTH_FAILED', {
        platform,
        errorCode: 'developer_error',
        sanitizedMessage:
          'Android SHA-1 / package ae.masari.mobile / Web Client ID mismatch in Google Cloud Console.',
      });
      return {
        type: 'error',
        code: 'developer_error',
        message:
          'Google Sign-In configuration mismatch (DEVELOPER_ERROR). Verify Android SHA-1 and Web OAuth Client ID in Firebase / Google Cloud.',
      };
    }

    const isNetwork =
      upperCode === '7' ||
      upperCode === 'NETWORK_ERROR' ||
      /network|offline|timed?\s*out|connection/i.test(rawMessage);
    const errCode = isNetwork ? 'network_error' : rawCode || 'native_google_signin_failed';

    recordAuthDiagnosticStage('GOOGLE_OAUTH_FAILED', {
      platform,
      errorCode: errCode,
    });
    return {
      type: 'error',
      code: errCode,
      message: isNetwork
        ? 'Network connection failed during Google Sign-In.'
        : 'Google Sign-In could not be completed. Please try again.',
    };
  }
}
