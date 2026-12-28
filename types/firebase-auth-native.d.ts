import type { Persistence, ReactNativeAsyncStorage } from 'firebase/auth';

// The RN runtime exports this helper; Firebase's cross-platform public declarations omit it.
declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
