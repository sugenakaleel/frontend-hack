import type { FirebaseApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';

import { secureFirebasePersistenceStorage } from '@/services/secureTokenStorage';
export { isFirebaseClientConfigured as isPlatformAuthConfigured } from '@/config/env';

export function initializePlatformAuth(app: FirebaseApp) {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(secureFirebasePersistenceStorage),
    });
  } catch {
    return getAuth(app);
  }
}
