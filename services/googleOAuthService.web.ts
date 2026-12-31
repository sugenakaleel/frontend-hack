import { signInAnonymously } from 'firebase/auth';

import { initializeMasariFirebaseAuth } from '@/lib/firebaseAuth';
import type { AppLanguage } from '@/types/i18n';
import type { MasariAuthController } from './authController';

export async function signInWithPlatformGoogle(controller: MasariAuthController, appLanguage: AppLanguage) {
  const init = initializeMasariFirebaseAuth();
  if (init.status !== 'ready') {
    controller.reportMissingConfiguration();
    return;
  }
  init.auth.languageCode = appLanguage;
  await controller.completeFirebaseSignIn(async () => (await signInAnonymously(init.auth)).user);
}

export async function signOutNativeGoogleAccount(): Promise<void> {
  // No separate native account on web; the adapter signs out of Firebase.
}
