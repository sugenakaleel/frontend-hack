import type {
  AuthActionError,
  AuthenticatedSessionSummary,
  AuthLifecycleStatus,
  BackendGoogleSessionResponse,
  GoogleOAuthTokens,
} from '../types/auth.ts';
import type { AppLanguage } from '../types/i18n.ts';
import type {
  OnboardingStatus,
  ProfilePhotoStatus,
} from '../types/onboarding.ts';
import { validateBackendGoogleSessionResponse } from './authSchemas.ts';
import { appLogger } from '../utils/logger.ts';
import { requestFailureMessage } from '../utils/requestFailureMessage.ts';
import { recordAuthDiagnosticStage } from './authStageLogger.ts';

export interface MinimalFirebaseUser {
  readonly uid: string;
  readonly emailVerified: boolean;
  readonly providerData?: readonly { readonly providerId?: string }[];
  getIdToken(forceRefresh?: boolean): Promise<string>;
}

export interface AuthProviderAdapter {
  readonly emitsCredentialStage?: boolean;
  initialize():
    | { readonly status: 'ready' }
    | { readonly status: 'unconfigured' }
    | { readonly status: 'error'; readonly message: string };
  subscribeAuthState(
    onUser: (user: MinimalFirebaseUser | null) => void,
    onError: (error: unknown) => void,
  ): () => void;
  signInWithGoogleTokens(tokens: GoogleOAuthTokens): Promise<MinimalFirebaseUser>;
  signOut(): Promise<void>;
  getCurrentUser(): MinimalFirebaseUser | null;
}

export interface BackendSessionSyncAdapter {
  isConfigured(): boolean;
  bootstrapGoogleSession(
    idToken: string,
    appLanguage: AppLanguage,
    explicitLanguageSelection?: boolean,
  ): Promise<BackendGoogleSessionResponse>;
  revokeSession(idToken: string): Promise<unknown>;
}

export interface TokenStorageAdapter {
  getAuthToken(): Promise<string | null>;
  setAuthToken(token: string): Promise<void>;
  clearAuthSession(): Promise<void>;
}

export interface AuthControllerSnapshot {
  readonly status: AuthLifecycleStatus;
  readonly session: AuthenticatedSessionSummary | null;
  readonly actionError: AuthActionError | null;
  readonly initErrorMessage: string | null;
  readonly isSigningIn: boolean;
  readonly isSigningOut: boolean;
  readonly canRetryBackendSync: boolean;
}

type AuthFailureSource = 'firebase' | 'backend';

function classifyAuthError(
  error: unknown,
  source: AuthFailureSource,
  language: AppLanguage,
): AuthActionError {
  const errObj = typeof error === 'object' && error !== null ? error : {};
  const code = String((errObj as { code?: unknown }).code ?? '').toLowerCase();
  const status = Number((errObj as { status?: unknown }).status ?? 0);

  if (code === 'api_not_configured') {
    return {
      code: 'configuration_missing',
      messageKey: 'auth.configMissingError',
      fallbackMessage: requestFailureMessage(language),
    };
  }

  if (code.includes('user-disabled') || status === 403) {
    return {
      code: 'user_disabled',
      messageKey: 'auth.userDisabledError',
      fallbackMessage:
        'This account is disabled or not permitted to access TawteenPro.',
    };
  }

  if (
    status === 401 ||
    code.includes('user-token-expired') ||
    code.includes('invalid-user-token') ||
    code.includes('id-token-expired') ||
    code.includes('id-token-revoked')
  ) {
    return {
      code: 'token_invalid_or_expired',
      messageKey: 'auth.invalidOrExpiredTokenError',
      fallbackMessage:
        'Your authentication token is invalid or expired. Please sign in with Google again.',
    };
  }

  if (
    code.includes('network') ||
    code === 'request_timeout' ||
    status === 408 ||
    status === 504
  ) {
    return {
      code: 'network_error',
      messageKey: 'auth.networkError',
      fallbackMessage:
        'Network connection failed while verifying your Google sign-in. Check your connection and tap Continue with Google to retry.',
    };
  }

  if (source === 'firebase' || code.startsWith('auth/')) {
    return {
      code: 'firebase_auth_failed',
      messageKey: 'auth.firebaseAuthError',
      fallbackMessage:
        'Firebase could not verify your Google credential. Please try signing in again.',
    };
  }

  if (status === 422 || code === 'validation_error') {
    return {
      code: 'validation_error',
      messageKey: 'auth.backendValidationError',
      fallbackMessage:
        'TawteenPro rejected the sign-in request format. Tap Continue with Google to retry.',
    };
  }

  if (code === 'malformed_response') {
    return {
      code: 'malformed_response',
      messageKey: 'auth.unexpectedServerError',
      fallbackMessage:
        'TawteenPro encountered an unexpected server response. Tap Continue with Google to retry.',
    };
  }

  if (status === 503 || status === 502 || code === 'service_unavailable') {
    return {
      code: 'backend_unavailable',
      messageKey: 'auth.backendUnavailableError',
      fallbackMessage:
        'TawteenPro career service is temporarily unavailable. Tap Continue with Google to retry.',
    };
  }

  if (status >= 500) {
    return {
      code: 'server_error',
      messageKey: 'auth.unexpectedServerError',
      fallbackMessage:
        'TawteenPro encountered an unexpected server error while starting your session. Tap Continue with Google to retry.',
    };
  }

  return {
    code: 'auth_failed',
    messageKey: 'auth.authFailedError',
    fallbackMessage: 'Google authentication could not be completed. Please try again.',
  };
}

function isTerminalCredentialError(error: unknown): boolean {
  const errObj = typeof error === 'object' && error !== null ? error : {};
  const code = String((errObj as { code?: unknown }).code ?? '').toLowerCase();
  const status = Number((errObj as { status?: unknown }).status ?? 0);
  return (
    status === 401 ||
    status === 403 ||
    code === 'api_not_configured' ||
    code.includes('user-token-expired') ||
    code.includes('user-disabled') ||
    code.includes('invalid-user-token') ||
    code.includes('invalid-credential') ||
    code.includes('user-not-found')
  );
}

/**
 * Pure, framework-agnostic authentication lifecycle controller for Masari.
 * Keeps authentication logic isolated from React UI, prevents duplicate sign-in taps,
 * validates FastAPI session responses before authenticating, preserves recoverable
 * backend session retries without duplicate OAuth prompts, and never logs tokens or PII.
 */
export class MasariAuthController {
  private snapshot: AuthControllerSnapshot = {
    status: 'initializing',
    session: null,
    actionError: null,
    initErrorMessage: null,
    isSigningIn: false,
    isSigningOut: false,
    canRetryBackendSync: false,
  };

  private readonly listeners = new Set<(snapshot: AuthControllerSnapshot) => void>();
  private unsubscribeFirebase: (() => void) | null = null;
  private manualSignInActive = false;
  private pendingBackendSyncUser: MinimalFirebaseUser | null = null;

  private readonly authAdapter: AuthProviderAdapter;
  private readonly backendAdapter: BackendSessionSyncAdapter;
  private readonly tokenStorage: TokenStorageAdapter;
  private readonly getAppLanguage: () => AppLanguage;
  private readonly getHasExplicitLanguageChoice: () => boolean;
  private readonly onBackendLanguageResolved?: (language: AppLanguage) => Promise<void> | void;

  public constructor(params: {
    authAdapter: AuthProviderAdapter;
    backendAdapter: BackendSessionSyncAdapter;
    tokenStorage: TokenStorageAdapter;
    getAppLanguage?: () => AppLanguage;
    getHasExplicitLanguageChoice?: () => boolean;
    onBackendLanguageResolved?: (language: AppLanguage) => Promise<void> | void;
  }) {
    this.authAdapter = params.authAdapter;
    this.backendAdapter = params.backendAdapter;
    this.tokenStorage = params.tokenStorage;
    this.getAppLanguage = params.getAppLanguage ?? (() => 'en');
    this.getHasExplicitLanguageChoice = params.getHasExplicitLanguageChoice ?? (() => false);
    this.onBackendLanguageResolved = params.onBackendLanguageResolved;
  }

  public getSnapshot(): AuthControllerSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: (snapshot: AuthControllerSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<AuthControllerSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  public async startInitialization(): Promise<void> {
    this.disposeSubscription();
    this.pendingBackendSyncUser = null;
    this.emit({
      status: 'initializing',
      initErrorMessage: null,
      actionError: null,
      canRetryBackendSync: false,
    });

    const initResult = this.authAdapter.initialize();
    if (initResult.status === 'error') {
      appLogger.warn('[MasariAuth] provider_initialization_failed');
      this.emit({
        status: 'init_error',
        session: null,
        initErrorMessage: requestFailureMessage(this.getAppLanguage()),
      });
      return;
    }

    if (initResult.status === 'unconfigured') {
      await this.tokenStorage.clearAuthSession();
      this.emit({
        status: 'unauthenticated',
        session: null,
      });
      return;
    }

    await new Promise<void>((resolve) => {
      let initialResolved = false;
      const finishInitial = (): void => {
        if (!initialResolved) {
          initialResolved = true;
          resolve();
        }
      };

      this.unsubscribeFirebase = this.authAdapter.subscribeAuthState(
        (user) => {
          if (this.manualSignInActive) {
            finishInitial();
            return;
          }
          void this.handleRestoredOrChangedUser(user, !initialResolved).finally(finishInitial);
        },
        () => {
          appLogger.warn('[MasariAuth] saved_session_check_failed');
          this.emit({
            status: 'init_error',
            session: null,
            initErrorMessage: requestFailureMessage(this.getAppLanguage()),
          });
          finishInitial();
        },
      );
    });
  }

  private async handleRestoredOrChangedUser(
    user: MinimalFirebaseUser | null,
    isInitialStartup: boolean,
  ): Promise<void> {
    if (!user) {
      this.pendingBackendSyncUser = null;
      await this.tokenStorage.clearAuthSession();
      this.emit({
        status: 'unauthenticated',
        session: null,
        canRetryBackendSync: false,
      });
      return;
    }

    let tokenRetrieved = false;
    try {
      const idToken = await user.getIdToken(false);
      tokenRetrieved = true;
      recordAuthDiagnosticStage('FIREBASE_ID_TOKEN_RETRIEVED');
      await this.tokenStorage.setAuthToken(idToken);
      const summary = await this.syncWithBackendStrict(user, idToken, false);
      this.pendingBackendSyncUser = null;
      this.emit({
        status: 'authenticated',
        session: summary,
        actionError: null,
        initErrorMessage: null,
        canRetryBackendSync: false,
      });
      recordAuthDiagnosticStage('AUTHENTICATION_COMPLETED', {
        isNewUser: summary.isNewUser,
        hasStudentProfile: summary.hasStudentProfile,
      });
    } catch (error) {
      const failureSource: AuthFailureSource = tokenRetrieved ? 'backend' : 'firebase';
      if (isTerminalCredentialError(error)) {
        this.pendingBackendSyncUser = null;
        await this.safeForceClearFirebaseAndStorage();
        this.emit({
          status: 'unauthenticated',
          session: null,
          canRetryBackendSync: false,
          actionError: isInitialStartup ? null : classifyAuthError(error, failureSource, this.getAppLanguage()),
        });
        return;
      }
      if (isInitialStartup) {
        appLogger.warn(`[MasariAuth] saved_session_restore_failed source=${failureSource}`);
        this.emit({
          status: 'init_error',
          session: null,
          canRetryBackendSync: false,
          initErrorMessage: requestFailureMessage(this.getAppLanguage()),
        });
      } else {
        this.pendingBackendSyncUser = user;
        this.emit({
          status: 'unauthenticated',
          session: null,
          canRetryBackendSync: true,
          actionError: classifyAuthError(error, failureSource, this.getAppLanguage()),
        });
      }
    }
  }

  private async syncWithBackendStrict(
    user: MinimalFirebaseUser,
    idToken: string,
    retryAttempt: boolean,
  ): Promise<AuthenticatedSessionSummary> {
    if (!this.backendAdapter.isConfigured()) {
      recordAuthDiagnosticStage('BACKEND_SESSION_FAILED', {
        httpStatus: 0,
        errorCode: 'api_not_configured',
        sanitizedMessage: 'Backend API URL is not configured.',
        retryAttempt,
      });
      throw Object.assign(new Error('Backend API URL is not configured.'), {
        code: 'api_not_configured',
        status: 0,
      });
    }

    recordAuthDiagnosticStage('BACKEND_SESSION_REQUEST_STARTED', { retryAttempt });

    try {
      const explicitChoice = this.getHasExplicitLanguageChoice();
      const rawSession = await this.backendAdapter.bootstrapGoogleSession(
        idToken,
        this.getAppLanguage(),
        explicitChoice,
      );
      const backendSession = validateBackendGoogleSessionResponse(rawSession, user.uid);

      recordAuthDiagnosticStage('BACKEND_SESSION_SUCCEEDED', {
        httpStatus: backendSession.is_new_user ? 201 : 200,
        isNewUser: backendSession.is_new_user,
        hasStudentProfile: backendSession.has_student_profile,
        retryAttempt,
      });

      if (!explicitChoice && this.onBackendLanguageResolved) {
        await this.onBackendLanguageResolved(backendSession.app_language);
      }

      const onboardingCompleted =
        backendSession.onboarding_completed ?? backendSession.has_student_profile;
      const onboardingStatus: OnboardingStatus =
        backendSession.onboarding_status ??
        (onboardingCompleted ? 'completed' : 'not_started');
      const missingMandatoryFields =
        backendSession.missing_mandatory_fields ?? [];
      const profilePhotoStatus: ProfilePhotoStatus =
        backendSession.profile_photo_status ??
        (onboardingCompleted ? 'skipped' : 'pending');
      const photoStepCompleted =
        backendSession.photo_step_completed ??
        profilePhotoStatus !== 'pending';

      return {
        uid: backendSession.user_id,
        providerId: backendSession.sign_in_provider,
        isAdmin: backendSession.is_admin === true,
        emailVerified: backendSession.email_verified,
        isNewUser: backendSession.is_new_user,
        hasStudentProfile: backendSession.has_student_profile || onboardingCompleted,
        onboardingStatus,
        onboardingCompleted,
        missingMandatoryFields,
        profilePhotoStatus,
        photoStepCompleted,
        backendSynced: true,
      };
    } catch (error) {
      const errObj = typeof error === 'object' && error !== null ? error : {};
      const errCode = String((errObj as { code?: unknown }).code ?? 'backend_error');
      const httpStatus = Number((errObj as { status?: unknown }).status ?? 0);
      const errMessage =
        error instanceof Error ? error.message : 'Backend session verification failed.';
      recordAuthDiagnosticStage('BACKEND_SESSION_FAILED', {
        httpStatus,
        errorCode: errCode,
        sanitizedMessage: errMessage,
        retryAttempt,
      });
      throw error;
    }
  }

  public reportMissingConfiguration(): void {
    appLogger.warn('[MasariAuth] sign_in_configuration_missing');
    this.emit({
      isSigningIn: false,
      actionError: {
        code: 'configuration_missing',
        messageKey: 'auth.configMissingError',
        fallbackMessage: requestFailureMessage(this.getAppLanguage()),
      },
    });
  }

  public reportOAuthFailure(errorCode: string): void {
    const normalized = errorCode.toLowerCase();
    if (normalized === 'invalid_redirect_uri' || normalized === 'custom_scheme_disabled') {
      appLogger.warn(`[MasariAuth] ${normalized}`);
      this.emit({
        isSigningIn: false,
        actionError: {
          code: normalized,
          messageKey: normalized === 'invalid_redirect_uri' ? 'auth.invalidRedirectError' : 'auth.customSchemeDisabledError',
          fallbackMessage: requestFailureMessage(this.getAppLanguage()),
        },
      });
      return;
    }

    if (normalized === 'developer_error') {
      this.emit({
        isSigningIn: false,
        actionError: {
          code: 'configuration_missing',
          messageKey: 'auth.googleClientMismatchError',
          fallbackMessage:
            'Google could not verify this version of TawteenPro. Contact TawteenPro support and mention sign-in error 10.',
        },
      });
      return;
    }

    const isNetwork = normalized.includes('network');
    this.emit({
      isSigningIn: false,
      actionError: isNetwork
        ? {
            code: 'network_error',
            messageKey: 'auth.networkError',
            fallbackMessage:
              'Network connection failed while verifying your Google sign-in. Check your connection and try again.',
          }
        : {
            code: 'google_oauth_failed',
            messageKey: 'auth.googleOAuthError',
            fallbackMessage:
              'Google sign-in could not be completed. Please try again.',
          },
    });
  }

  public handleUserCancelledSignIn(): void {
    this.emit({
      isSigningIn: false,
      actionError: null,
    });
  }

  public clearActionError(): void {
    if (this.snapshot.actionError !== null) {
      this.emit({ actionError: null });
    }
  }

  public syncOnboardingProgress(params: {
    readonly onboardingStatus: OnboardingStatus;
    readonly onboardingCompleted: boolean;
    readonly missingMandatoryFields: readonly string[];
    readonly profilePhotoStatus?: ProfilePhotoStatus;
    readonly photoStepCompleted?: boolean;
  }): void {
    const current = this.snapshot.session;
    if (!current) {
      return;
    }
    const nextHasStudentProfile =
      current.hasStudentProfile || params.onboardingCompleted;
    const nextPhotoStatus: ProfilePhotoStatus =
      params.profilePhotoStatus ?? current.profilePhotoStatus;
    const nextPhotoStepCompleted =
      params.photoStepCompleted ??
      (params.profilePhotoStatus !== undefined
        ? params.profilePhotoStatus !== 'pending'
        : current.photoStepCompleted);
    const sameMissingFields =
      current.missingMandatoryFields.length ===
        params.missingMandatoryFields.length &&
      current.missingMandatoryFields.every(
        (field, idx) => field === params.missingMandatoryFields[idx],
      );
    if (
      current.hasStudentProfile === nextHasStudentProfile &&
      current.onboardingStatus === params.onboardingStatus &&
      current.onboardingCompleted === params.onboardingCompleted &&
      current.profilePhotoStatus === nextPhotoStatus &&
      current.photoStepCompleted === nextPhotoStepCompleted &&
      sameMissingFields
    ) {
      return;
    }
    this.emit({
      session: {
        ...current,
        hasStudentProfile: nextHasStudentProfile,
        onboardingStatus: params.onboardingStatus,
        onboardingCompleted: params.onboardingCompleted,
        missingMandatoryFields: [...params.missingMandatoryFields],
        profilePhotoStatus: nextPhotoStatus,
        photoStepCompleted: nextPhotoStepCompleted,
      },
    });
  }

  public async completeGoogleSignIn(tokens: GoogleOAuthTokens): Promise<boolean> {
    if (this.snapshot.isSigningIn) {
      return false;
    }
    if (!tokens.idToken || !tokens.idToken.trim()) {
      this.emit({
        isSigningIn: false,
        actionError: {
          code: 'google_oauth_failed',
          messageKey: 'auth.googleOAuthError',
          fallbackMessage: 'Google authentication did not return a valid ID token.',
        },
      });
      return false;
    }

    return this.completeFirebaseSignIn(() => {
      if (!this.authAdapter.emitsCredentialStage) {
        recordAuthDiagnosticStage('FIREBASE_CREDENTIAL_CREATED');
      }
      return this.authAdapter.signInWithGoogleTokens(tokens);
    });
  }

  public async completeFirebaseSignIn(signIn: () => Promise<MinimalFirebaseUser>): Promise<boolean> {
    if (this.snapshot.isSigningIn) return false;
    // Lock before opening the popup: Firebase may notify the observer before the popup resolves.
    this.manualSignInActive = true;
    this.emit({ isSigningIn: true, actionError: null });

    let firebaseUser: MinimalFirebaseUser | null = null;
    let firebaseTokenRetrieved = false;
    try {
      firebaseUser = await signIn();
      recordAuthDiagnosticStage('FIREBASE_SIGN_IN_SUCCEEDED');

      const firebaseIdToken = await firebaseUser.getIdToken(true);
      if (!firebaseIdToken || !firebaseIdToken.trim()) {
        throw Object.assign(new Error('Firebase ID token was empty.'), {
          code: 'auth/invalid-user-token',
        });
      }
      firebaseTokenRetrieved = true;
      recordAuthDiagnosticStage('FIREBASE_ID_TOKEN_RETRIEVED');

      await this.tokenStorage.setAuthToken(firebaseIdToken);
      const summary = await this.syncWithBackendStrict(
        firebaseUser,
        firebaseIdToken,
        false,
      );

      this.pendingBackendSyncUser = null;
      this.emit({
        status: 'authenticated',
        session: summary,
        isSigningIn: false,
        actionError: null,
        canRetryBackendSync: false,
      });
      recordAuthDiagnosticStage('AUTHENTICATION_COMPLETED', {
        isNewUser: summary.isNewUser,
        hasStudentProfile: summary.hasStudentProfile,
      });
      return true;
    } catch (error) {
      const failureSource: AuthFailureSource = firebaseTokenRetrieved
        ? 'backend'
        : 'firebase';
      if (
        firebaseUser !== null &&
        firebaseTokenRetrieved &&
        !isTerminalCredentialError(error)
      ) {
        this.pendingBackendSyncUser = firebaseUser;
        this.emit({
          status: 'unauthenticated',
          session: null,
          isSigningIn: false,
          canRetryBackendSync: true,
          actionError: classifyAuthError(error, failureSource, this.getAppLanguage()),
        });
        return false;
      }

      this.pendingBackendSyncUser = null;
      await this.safeForceClearFirebaseAndStorage();
      this.emit({
        status: 'unauthenticated',
        session: null,
        isSigningIn: false,
        canRetryBackendSync: false,
        actionError: classifyAuthError(error, failureSource, this.getAppLanguage()),
      });
      return false;
    } finally {
      this.manualSignInActive = false;
    }
  }

  /**
   * Retries the FastAPI `POST /api/v1/auth/google/session` exchange using a freshly
   * minted Firebase ID token when Firebase authentication succeeded earlier but the
   * backend was temporarily unreachable or returned a recoverable error.
   */
  public async retryBackendSession(): Promise<boolean> {
    if (this.snapshot.isSigningIn) {
      return false;
    }
    const candidateUser =
      this.pendingBackendSyncUser ?? this.authAdapter.getCurrentUser();
    if (!candidateUser) {
      this.emit({ canRetryBackendSync: false });
      return false;
    }

    this.manualSignInActive = true;
    this.emit({ isSigningIn: true, actionError: null });

    let firebaseTokenRetrieved = false;
    try {
      const freshIdToken = await candidateUser.getIdToken(true);
      if (!freshIdToken || !freshIdToken.trim()) {
        throw Object.assign(new Error('Firebase ID token was empty.'), {
          code: 'auth/invalid-user-token',
        });
      }
      firebaseTokenRetrieved = true;
      recordAuthDiagnosticStage('FIREBASE_ID_TOKEN_RETRIEVED', {
        retryAttempt: true,
      });

      await this.tokenStorage.setAuthToken(freshIdToken);
      const summary = await this.syncWithBackendStrict(
        candidateUser,
        freshIdToken,
        true,
      );

      this.pendingBackendSyncUser = null;
      this.emit({
        status: 'authenticated',
        session: summary,
        isSigningIn: false,
        actionError: null,
        canRetryBackendSync: false,
      });
      recordAuthDiagnosticStage('AUTHENTICATION_COMPLETED', {
        isNewUser: summary.isNewUser,
        hasStudentProfile: summary.hasStudentProfile,
        retryAttempt: true,
      });
      return true;
    } catch (error) {
      const failureSource: AuthFailureSource = firebaseTokenRetrieved
        ? 'backend'
        : 'firebase';
      if (isTerminalCredentialError(error) || !firebaseTokenRetrieved) {
        this.pendingBackendSyncUser = null;
        await this.safeForceClearFirebaseAndStorage();
        this.emit({
          status: 'unauthenticated',
          session: null,
          isSigningIn: false,
          canRetryBackendSync: false,
          actionError: classifyAuthError(error, failureSource, this.getAppLanguage()),
        });
        return false;
      }

      this.pendingBackendSyncUser = candidateUser;
      this.emit({
        status: 'unauthenticated',
        session: null,
        isSigningIn: false,
        canRetryBackendSync: true,
        actionError: classifyAuthError(error, failureSource, this.getAppLanguage()),
      });
      return false;
    } finally {
      this.manualSignInActive = false;
    }
  }

  public async getValidIdToken(): Promise<string | null> {
    const liveUser = this.authAdapter.getCurrentUser();
    if (liveUser) {
      try {
        const freshToken = await liveUser.getIdToken(false);
        await this.tokenStorage.setAuthToken(freshToken);
        return freshToken;
      } catch {
        return null;
      }
    }
    return this.tokenStorage.getAuthToken();
  }

  public async signOut(): Promise<void> {
    if (this.snapshot.isSigningOut) {
      return;
    }
    this.emit({ isSigningOut: true, actionError: null });
    try {
      const token =
        (await this.getValidIdToken()) ?? (await this.tokenStorage.getAuthToken());
      if (token && this.backendAdapter.isConfigured()) {
        try {
          await this.backendAdapter.revokeSession(token);
        } catch {
          // Proceed with local & Firebase sign-out even if backend revocation fails or device is offline
        }
      }
      this.pendingBackendSyncUser = null;
      await this.safeForceClearFirebaseAndStorage();
    } finally {
      this.emit({
        status: 'unauthenticated',
        session: null,
        isSigningOut: false,
        initErrorMessage: null,
        canRetryBackendSync: false,
      });
    }
  }

  public async resetCorruptedSessionToLogin(): Promise<void> {
    this.disposeSubscription();
    this.pendingBackendSyncUser = null;
    await this.safeForceClearFirebaseAndStorage();
    this.emit({
      status: 'unauthenticated',
      session: null,
      initErrorMessage: null,
      actionError: null,
      canRetryBackendSync: false,
    });
  }

  private async safeForceClearFirebaseAndStorage(): Promise<void> {
    try {
      await this.authAdapter.signOut();
    } catch {
      // Ignore Firebase sign-out error when auth was uninitialized
    }
    await this.tokenStorage.clearAuthSession();
  }

  public disposeSubscription(): void {
    if (this.unsubscribeFirebase) {
      this.unsubscribeFirebase();
      this.unsubscribeFirebase = null;
    }
  }
}
