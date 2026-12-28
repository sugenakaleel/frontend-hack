import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';

import { publicConfig } from '@/config/env';
import { initializePlatformAuth, isPlatformAuthConfigured } from './firebaseAuthPlatform';

export type FirebaseAuthInitResult =
  | { readonly status: 'ready'; readonly auth: Auth }
  | { readonly status: 'unconfigured' }
  | { readonly status: 'error'; readonly message: string };

let cachedAuth: Auth | null = null;

/**
 * Centralized single-instance Firebase Auth initializer for Masari.
 * Uses device-secure native persistence or ephemeral browser memory.
 */
export function initializeMasariFirebaseAuth(): FirebaseAuthInitResult {
  if (!isPlatformAuthConfigured(publicConfig)) {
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

    cachedAuth = initializePlatformAuth(app);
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
