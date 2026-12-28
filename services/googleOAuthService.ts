import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

import { publicConfig, type PublicAppConfig } from '@/config/env';
import {
  executeNativeGoogleSignInFlow,
  type NativeGoogleSignInOutcome,
  type NativeGoogleSignInSdkAdapter,
} from '@/services/nativeGoogleSignInCore';
import type { AppLanguage } from '@/types/i18n';
import type { MasariAuthController } from './authController';

export async function signInWithPlatformGoogle(controller: MasariAuthController, appLanguage: AppLanguage) {
  const outcome = await performNativeGoogleOAuth({ appLanguage });
  switch (outcome.type) {
    case 'unconfigured': return controller.reportMissingConfiguration();
    case 'cancelled': return controller.handleUserCancelledSignIn();
    case 'error': return controller.reportOAuthFailure(outcome.code);
    case 'success': await controller.completeGoogleSignIn(outcome.tokens);
  }
}

export type GoogleOAuthOutcome = NativeGoogleSignInOutcome;

export interface PerformNativeGoogleOAuthOptions {
  readonly appLanguage?: AppLanguage;
  readonly platform?: 'android' | 'ios' | string;
  readonly config?: PublicAppConfig;
  readonly sdkAdapter?: NativeGoogleSignInSdkAdapter;
}

/**
 * Executes native Google account selection using Google Credential Manager on Android
 * and GoogleSignIn SDK on iOS (@react-native-google-signin/google-signin), returning
 * the verified Google OIDC ID token for Firebase Authentication.
 * Never opens an embedded WebView or browser Custom Tab.
 */
export async function performNativeGoogleOAuth(
  options: PerformNativeGoogleOAuthOptions = {},
): Promise<GoogleOAuthOutcome> {
  const platform = options.platform ?? Platform.OS;
  const config = options.config ?? publicConfig;
  const sdk = options.sdkAdapter ?? GoogleSignin;

  return executeNativeGoogleSignInFlow({
    sdk,
    config,
    platform,
  });
}

export async function signOutNativeGoogleAccount(): Promise<void> {
  try {
    if (GoogleSignin.hasPreviousSignIn()) {
      await GoogleSignin.signOut();
    }
  } catch {
    // Best-effort native Google session clear so next login shows account selector cleanly
  }
}
