import type { AppLanguage, TextDirection } from './i18n';
import type { OnboardingStatus, ProfilePhotoStatus } from './onboarding';

export type AuthLifecycleStatus =
  | 'initializing'
  | 'unauthenticated'
  | 'authenticated'
  | 'init_error';

export type AuthErrorCode =
  | 'configuration_missing'
  | 'invalid_redirect_uri'
  | 'custom_scheme_disabled'
  | 'google_oauth_failed'
  | 'firebase_auth_failed'
  | 'token_invalid_or_expired'
  | 'cancelled'
  | 'network_error'
  | 'backend_unavailable'
  | 'backend_rejected'
  | 'user_disabled'
  | 'validation_error'
  | 'malformed_response'
  | 'server_error'
  | 'init_failed'
  | 'auth_failed';

export type AuthErrorMessageKey =
  | 'auth.configMissingError'
  | 'auth.invalidRedirectError'
  | 'auth.customSchemeDisabledError'
  | 'auth.googleClientMismatchError'
  | 'auth.googleOAuthError'
  | 'auth.firebaseAuthError'
  | 'auth.invalidOrExpiredTokenError'
  | 'auth.networkError'
  | 'auth.backendUnavailableError'
  | 'auth.backendValidationError'
  | 'auth.unexpectedServerError'
  | 'auth.userDisabledError'
  | 'auth.sessionSyncRetryError'
  | 'auth.authFailedError';

export interface AuthActionError {
  readonly code: AuthErrorCode;
  readonly messageKey: AuthErrorMessageKey;
  readonly fallbackMessage: string;
}

export interface AuthenticatedSessionSummary {
  readonly isAdmin?: boolean;
  readonly uid: string;
  readonly providerId: string;
  readonly emailVerified: boolean;
  readonly isNewUser: boolean;
  readonly hasStudentProfile: boolean;
  readonly onboardingStatus: OnboardingStatus;
  readonly onboardingCompleted: boolean;
  readonly missingMandatoryFields: readonly string[];
  readonly profilePhotoStatus: ProfilePhotoStatus;
  readonly photoStepCompleted: boolean;
  readonly backendSynced: boolean;
}

export interface BackendLocaleEnvelope {
  readonly app_language?: AppLanguage;
  readonly language?: string;
  readonly locale?: string;
  readonly text_direction: TextDirection;
  readonly is_rtl: boolean;
  readonly label?: string;
}

/**
 * Exact response schema of FastAPI POST /api/v1/auth/google/session (main.py).
 */
export interface BackendGoogleSessionResponse {
  readonly is_admin?: boolean;
  readonly user_id: string;
  readonly is_new_user: boolean;
  readonly auth_mode: 'firebase' | 'dev_token';
  readonly sign_in_provider: string;
  readonly email_verified: boolean;
  readonly sign_in_count: number;
  readonly has_student_profile: boolean;
  readonly onboarding_status?: OnboardingStatus;
  readonly onboarding_completed?: boolean;
  readonly missing_mandatory_fields?: readonly string[];
  readonly missing_optional_fields?: readonly string[];
  readonly profile_photo_status?: ProfilePhotoStatus;
  readonly photo_step_completed?: boolean;
  readonly has_approved_profile_photo?: boolean;
  readonly completion_percentage?: number;
  readonly app_language: AppLanguage;
  readonly content_language: string;
  readonly app_locale: BackendLocaleEnvelope;
  readonly content_locale: BackendLocaleEnvelope;
}

export interface BackendRevokeSessionResponse {
  readonly user_id: string;
  readonly sessions_revoked: boolean;
  readonly tokens_revoked_before_epoch: number;
  readonly revoked_at: string;
  readonly firebase_revocation_attempted: boolean;
  readonly firebase_revoked: boolean;
}

export interface GoogleOAuthTokens {
  readonly idToken: string;
  readonly accessToken?: string | null;
}
