import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

import { StudentReminderSync } from '@/components/StudentReminderSync';
import { studentRegistrationRepository } from '@/features/auth/studentRegistration';
import { studentReminders } from '@/services/studentReminders';
import { apiClient } from '@/services/apiClient';
import { authApi } from '@/services/authApi';
import {
  MasariAuthController,
  type AuthControllerSnapshot,
} from '@/services/authController';
import {
  runDevAuthAndBackendDiagnostics,
  type DevAuthDiagnosticsReport,
} from '@/services/authDiagnostics';
import { createFirebaseAuthAdapter } from '@/services/firebaseAuthAdapter';
import { signInWithPlatformGoogle } from '@/services/googleOAuthService';
import { secureTokenStorage } from '@/services/secureTokenStorage';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import type {
  OnboardingStatus,
  ProfilePhotoStatus,
} from '@/types/onboarding';

export interface AuthContextValue extends AuthControllerSnapshot {
  readonly signInWithGoogle: () => Promise<void>;
  readonly retryBackendSession: () => Promise<boolean>;
  readonly runDevDiagnostics: () => Promise<DevAuthDiagnosticsReport>;
  readonly signOut: () => Promise<void>;
  readonly retryInitialization: () => Promise<void>;
  readonly resetToSignIn: () => Promise<void>;
  readonly clearError: () => void;
  readonly syncOnboardingProgress: (params: {
    readonly onboardingStatus: OnboardingStatus;
    readonly onboardingCompleted: boolean;
    readonly missingMandatoryFields: readonly string[];
    readonly profilePhotoStatus?: ProfilePhotoStatus;
    readonly photoStepCompleted?: boolean;
  }) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  readonly children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps): React.JSX.Element {
  const controllerRef = useRef<MasariAuthController | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = new MasariAuthController({
      authAdapter: createFirebaseAuthAdapter(),
      backendAdapter: authApi,
      tokenStorage: secureTokenStorage,
      getAppLanguage: () => usePreferencesStore.getState().appLanguage,
      getHasExplicitLanguageChoice: () =>
        usePreferencesStore.getState().hasExplicitLanguageChoice,
      onBackendLanguageResolved: async (lang) => {
        await usePreferencesStore.getState().applyServerLanguageFallback(lang);
      },
    });
  }

  const controller = controllerRef.current;
  const [snapshot, setSnapshot] = useState<AuthControllerSnapshot>(() =>
    controller.getSnapshot(),
  );
  const oauthPromptLockRef = useRef(false);

  useEffect(() => {
    let active = true;
    apiClient.setTokenProvider(() => controller.getValidIdToken());
    apiClient.setLanguageProvider(() => usePreferencesStore.getState().appLanguage);
    const unsubscribe = controller.subscribe(next => {
      if (next.status !== 'initializing' || next.isSigningOut) {
        void studentReminders.bind(next.status === 'authenticated' && !next.isSigningOut ? next.session?.uid ?? null : null);
      }
      setSnapshot(next);
    });
    void usePreferencesStore
      .getState()
      .hydratePreferences()
      .finally(() => {
        if (active) {
          void controller.startInitialization();
        }
      });
    return () => {
      active = false;
      unsubscribe();
      controller.disposeSubscription();
    };
  }, [controller]);

  const signInWithGoogle = useCallback(async () => {
    if (oauthPromptLockRef.current || controller.getSnapshot().isSigningIn) {
      return;
    }
    oauthPromptLockRef.current = true;
    controller.clearActionError();
    try {
      if (controller.getSnapshot().canRetryBackendSync) {
        await controller.retryBackendSession();
        return;
      }
      await signInWithPlatformGoogle(controller, usePreferencesStore.getState().appLanguage);
    } finally {
      oauthPromptLockRef.current = false;
    }
  }, [controller]);

  const retryBackendSession = useCallback(async () => {
    return controller.retryBackendSession();
  }, [controller]);

  const runDevDiagnostics = useCallback(async () => {
    const rawScheme = Constants.expoConfig?.scheme;
    const registeredSchemes = Array.isArray(rawScheme)
      ? rawScheme
      : typeof rawScheme === 'string'
        ? [rawScheme]
        : undefined;
    return runDevAuthAndBackendDiagnostics({
      platform: Platform.OS,
      registeredSchemes,
    });
  }, []);

  const signOut = useCallback(async () => {
    await Promise.all([
      controller.signOut(),
      studentReminders.bind(null),
      studentRegistrationRepository(AsyncStorage).clearActiveDraft().catch(() => undefined),
    ]);
  }, [controller]);

  const retryInitialization = useCallback(async () => {
    await controller.startInitialization();
  }, [controller]);

  const resetToSignIn = useCallback(async () => {
    await controller.resetCorruptedSessionToLogin();
  }, [controller]);

  const clearError = useCallback(async () => {
    controller.clearActionError();
  }, [controller]);

  const syncOnboardingProgress = useCallback(
    (params: {
      readonly onboardingStatus: OnboardingStatus;
      readonly onboardingCompleted: boolean;
      readonly missingMandatoryFields: readonly string[];
      readonly profilePhotoStatus?: ProfilePhotoStatus;
      readonly photoStepCompleted?: boolean;
    }): void => {
      controller.syncOnboardingProgress(params);
    },
    [controller],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      ...snapshot,
      signInWithGoogle,
      retryBackendSession,
      runDevDiagnostics,
      signOut,
      retryInitialization,
      resetToSignIn,
      clearError,
      syncOnboardingProgress,
    }),
    [
      snapshot,
      signInWithGoogle,
      retryBackendSession,
      runDevDiagnostics,
      signOut,
      retryInitialization,
      resetToSignIn,
      clearError,
      syncOnboardingProgress,
    ],
  );

  return <AuthContext.Provider value={value}><StudentReminderSync />{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}
