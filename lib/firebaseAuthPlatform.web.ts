import type { FirebaseApp } from 'firebase/app';
import { browserSessionPersistence, inMemoryPersistence, initializeAuth } from 'firebase/auth';

export { isFirebaseBrowserConfigured as isPlatformAuthConfigured } from '@/config/env';

export function initializePlatformAuth(app: FirebaseApp) {
  // Resume a guest on refresh without retaining a permanent login.
  return initializeAuth(app, { persistence: [browserSessionPersistence, inMemoryPersistence] });
}
