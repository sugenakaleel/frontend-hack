import AsyncStorage from '@react-native-async-storage/async-storage';

import { ASYNC_PREFERENCE_KEYS } from '@/constants/storageKeys';
import type { AppLanguage } from '@/types/i18n';
import type { ThemeMode } from '@/types/theme';

/**
 * Non-sensitive UI preference persistence via AsyncStorage.
 * Authentication tokens and student PII must NEVER be stored here.
 */
export const preferencesStorage = {
  async getAppLanguage(): Promise<AppLanguage | null> {
    const raw = await AsyncStorage.getItem(ASYNC_PREFERENCE_KEYS.APP_LANGUAGE);
    return raw === 'ar' || raw === 'en' ? raw : null;
  },

  async setAppLanguage(language: AppLanguage): Promise<void> {
    await AsyncStorage.setItem(ASYNC_PREFERENCE_KEYS.APP_LANGUAGE, language);
  },

  async getThemeMode(): Promise<ThemeMode | null> {
    const raw = await AsyncStorage.getItem(ASYNC_PREFERENCE_KEYS.THEME_MODE);
    return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : null;
  },

  async setThemeMode(mode: ThemeMode): Promise<void> {
    await AsyncStorage.setItem(ASYNC_PREFERENCE_KEYS.THEME_MODE, mode);
  },
};
