import type { AuthLifecycleStatus } from '../../types/auth.ts';

export type GuardRouteZone =
  | 'root_index'
  | 'language_screen'
  | 'auth_group'
  | 'onboarding_group'
  | 'photo_screen'
  | 'app_group';

export type TargetAppHref =
  | '/(auth)/language'
  | '/(auth)/login'
  | '/(onboarding)/setup'
  | '/(onboarding)/photo'
  | '/(app)'
  | null;

/**
 * Determines whether the native static splash screen must remain visible.
 * Splash stays up ONLY while minimum local preference hydration, bundled offline
 * font registration, and initial auth session resolution are still in progress.
 */
export function shouldHoldNativeSplash(params: {
  readonly authStatus: AuthLifecycleStatus;
  readonly preferencesHydrated: boolean;
  readonly fontsReady?: boolean;
}): boolean {
  return (
    params.authStatus === 'initializing' ||
    !params.preferencesHydrated ||
    params.fontsReady === false
  );
}

/**
 * Pure centralized 5-stage route-guard decision engine:
 * 1. First-launch startup language selection (`/(auth)/language`) before login when `hasExplicitLanguageChoice === false`.
 * 2. Unauthenticated Google login (`/(auth)/login`).
 * 3. Incomplete student profile -> automatic Gemini Live onboarding (`/(onboarding)/setup` & `/manual`).
 * 4. Mandatory profile complete + photo step pending (`photoStepCompleted === false`) -> `/(onboarding)/photo`.
 * 5. Completed student + photo step handled (`approved` or `skipped`) -> `/(app)`.
 */
export function resolveRouteRedirect(params: {
  readonly authStatus: AuthLifecycleStatus;
  readonly zone: GuardRouteZone;
  readonly hasExplicitLanguageChoice?: boolean;
  readonly onboardingCompleted?: boolean;
  readonly photoStepCompleted?: boolean;
}): TargetAppHref {
  const { authStatus, zone } = params;

  if (authStatus === 'initializing' || authStatus === 'init_error') {
    return null;
  }

  const hasLanguageChoice = params.hasExplicitLanguageChoice ?? true;

  if (authStatus !== 'authenticated') {
    if (!hasLanguageChoice) {
      return zone === 'language_screen' ? null : '/(auth)/language';
    }
    if (zone === 'language_screen') {
      return '/(auth)/login';
    }
    return zone === 'auth_group' ? null : '/(auth)/login';
  }

  const isCompleted = params.onboardingCompleted === true;
  const isPhotoHandled = params.photoStepCompleted ?? true;

  const authenticatedTarget: TargetAppHref = !isCompleted
    ? '/(onboarding)/setup'
    : !isPhotoHandled
      ? '/(onboarding)/photo'
      : '/(app)';

  if (
    zone === 'root_index' ||
    zone === 'language_screen' ||
    zone === 'auth_group'
  ) {
    return authenticatedTarget;
  }

  if (zone === 'onboarding_group') {
    if (!isCompleted) {
      return null;
    }
    return isPhotoHandled ? '/(app)' : '/(onboarding)/photo';
  }

  if (zone === 'photo_screen') {
    if (!isCompleted) {
      return '/(onboarding)/setup';
    }
    return isPhotoHandled ? '/(app)' : null;
  }

  // zone === 'app_group'
  if (!isCompleted) {
    return '/(onboarding)/setup';
  }
  return isPhotoHandled ? null : '/(onboarding)/photo';
}
