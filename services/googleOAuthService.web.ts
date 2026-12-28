import { browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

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
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await controller.completeFirebaseSignIn(async () => {
    const result = await signInWithPopup(init.auth, provider, browserPopupRedirectResolver);
    return result.user;
  });
}

export async function signOutNativeGoogleAccount(): Promise<void> {
  // No separate native account on web; the adapter signs out of Firebase.
}
