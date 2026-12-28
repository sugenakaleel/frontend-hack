import type { FirebaseApp } from 'firebase/app';
import { inMemoryPersistence, initializeAuth } from 'firebase/auth';

export { isFirebaseBrowserConfigured as isPlatformAuthConfigured } from '@/config/env';

export function initializePlatformAuth(app: FirebaseApp) {
  // Do not fall back to getAuth(): its browser default persists the refresh token.
  return initializeAuth(app, { persistence: inMemoryPersistence });
}
