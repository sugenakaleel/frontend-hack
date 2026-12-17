import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';

import { initializeMasariFirebaseAuth } from '@/lib/firebaseAuth';
import type {
  AuthProviderAdapter,
  MinimalFirebaseUser,
} from '@/services/authController';
import { recordAuthDiagnosticStage } from '@/services/authStageLogger';
import { signOutNativeGoogleAccount } from '@/services/googleOAuthService';
import type { GoogleOAuthTokens } from '@/types/auth';

export function createFirebaseAuthAdapter(): AuthProviderAdapter {
  let activeAuth: Auth | null = null;

  return {
    emitsCredentialStage: true,
    initialize() {
      const result = initializeMasariFirebaseAuth();
      if (result.status === 'ready') {
        activeAuth = result.auth;
        return { status: 'ready' };
      }
      if (result.status === 'unconfigured') {
        activeAuth = null;
        return { status: 'unconfigured' };
      }
      activeAuth = null;
      return { status: 'error', message: result.message };
    },

    subscribeAuthState(onUser, onError) {
      if (!activeAuth) {
        onUser(null);
        return () => undefined;
      }
      return onAuthStateChanged(
        activeAuth,
        (user) => {
          onUser(user);
        },
        (err) => {
          onError(err);
        },
      );
    },

    async signInWithGoogleTokens(tokens: GoogleOAuthTokens): Promise<MinimalFirebaseUser> {
      const init = initializeMasariFirebaseAuth();
      if (init.status !== 'ready') {
        throw new Error('Firebase Authentication is not configured.');
      }
      activeAuth = init.auth;
      const primaryCredential = GoogleAuthProvider.credential(
        tokens.idToken,
        tokens.accessToken ?? undefined,
      );
      recordAuthDiagnosticStage('FIREBASE_CREDENTIAL_CREATED');
      try {
        const userCredential = await signInWithCredential(activeAuth, primaryCredential);
        return userCredential.user;
      } catch (error) {
        const errCode =
          typeof error === 'object' && error !== null
            ? String((error as { code?: unknown }).code ?? '')
            : '';
        if (errCode === 'auth/invalid-credential' && tokens.accessToken) {
          const accessTokenCredential = GoogleAuthProvider.credential(
            null,
            tokens.accessToken,
          );
          recordAuthDiagnosticStage('FIREBASE_CREDENTIAL_CREATED', {
            retryAttempt: true,
          });
          const fallbackCredential = await signInWithCredential(
            activeAuth,
            accessTokenCredential,
          );
          return fallbackCredential.user;
        }
        throw error;
      }
    },

    async signOut(): Promise<void> {
      await signOutNativeGoogleAccount();
      if (activeAuth) {
        await firebaseSignOut(activeAuth);
      }
    },

    getCurrentUser(): MinimalFirebaseUser | null {
      return activeAuth?.currentUser ?? null;
    },
  };
}
