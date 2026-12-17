import * as SecureStore from 'expo-secure-store';

import {
  createSecureTokenRepository,
  type FirebasePersistenceStorageAdapter,
  type SecureKeyValueDriver,
} from '@/services/securePersistenceCore';

const KEYCHAIN_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const expoSecureStoreDriver: SecureKeyValueDriver = {
  getItem(key: string): Promise<string | null> {
    return SecureStore.getItemAsync(key, KEYCHAIN_OPTIONS);
  },
  setItem(key: string, value: string): Promise<void> {
    return SecureStore.setItemAsync(key, value, KEYCHAIN_OPTIONS);
  },
  deleteItem(key: string): Promise<void> {
    return SecureStore.deleteItemAsync(key, KEYCHAIN_OPTIONS);
  },
};

const repository = createSecureTokenRepository(expoSecureStoreDriver);

/**
 * Hardware-backed SecureStore token & Firebase Auth session repository.
 * Firebase tokens are NEVER written to ordinary AsyncStorage or logged.
 */
export const secureTokenStorage = {
  getAuthToken: () => repository.getAuthToken(),
  setAuthToken: (token: string) => repository.setAuthToken(token),
  clearAuthSession: () => repository.clearAuthSession(),
};

export const secureFirebasePersistenceStorage: FirebasePersistenceStorageAdapter =
  repository.firebasePersistenceStorage;
