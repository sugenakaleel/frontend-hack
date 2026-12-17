import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';

import { isFirebaseClientConfigured, publicConfig } from '@/config/env';
import { secureFirebasePersistenceStorage } from '@/services/secureTokenStorage';

export type FirebaseAuthInitResult =
  | { readonly status: 'ready'; readonly auth: Auth }
  | { readonly status: 'unconfigured' }
  | { readonly status: 'error'; readonly message: string };

let cachedAuth: Auth | null = null;

/**
 * Centralized single-instance Firebase Auth initializer for Masari.
 * Persists Firebase sessions strictly via hardware-backed Expo SecureStore
 * (never ordinary AsyncStorage) and never introduces mock authentication.
 */
export function initializeMasariFirebaseAuth(): FirebaseAuthInitResult {
  if (!isFirebaseClientConfigured(publicConfig)) {
    return { status: 'unconfigured' };
  }
  if (cachedAuth !== null) {
    return { status: 'ready', auth: cachedAuth };
  }

  try {
    const existingApps = getApps();
    const app: FirebaseApp =
      existingApps.length > 0
        ? getApp()
        : initializeApp({
            apiKey: publicConfig.firebase.apiKey,
            authDomain: publicConfig.firebase.authDomain || undefined,
            projectId: publicConfig.firebase.projectId,
            storageBucket: publicConfig.firebase.storageBucket || undefined,
            messagingSenderId: publicConfig.firebase.messagingSenderId || undefined,
            appId: publicConfig.firebase.appId,
          });

    try {
      cachedAuth = initializeAuth(app, {
        persistence: getReactNativePersistence(secureFirebasePersistenceStorage),
      });
    } catch {
      cachedAuth = getAuth(app);
    }
    return { status: 'ready', auth: cachedAuth };
  } catch {
    return {
      status: 'error',
      message: 'Failed to initialize Firebase Authentication.',
    };
  }
}

export function getPreparedFirebaseAuth(): Auth | null {
  const res = initializeMasariFirebaseAuth();
  return res.status === 'ready' ? res.auth : null;
}
