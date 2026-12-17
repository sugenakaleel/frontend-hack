import { create } from 'zustand';

import { DEFAULT_APP_LANGUAGE, setI18nAppLanguage } from '@/lib/i18n';
import {
  applyDirectionAndReloadIfNeeded,
  syncNativeRtlPreference,
} from '@/lib/rtl';
import { apiClient } from '@/services/apiClient';
import { authApi } from '@/services/authApi';
import { preferencesStorage } from '@/services/preferencesStorage';
import type { AppLanguage } from '@/types/i18n';
import type { ThemeMode } from '@/types/theme';

export interface PreferencesState {
  readonly hydrated: boolean;
  readonly appLanguage: AppLanguage;
  readonly hasExplicitLanguageChoice: boolean;
  readonly themeMode: ThemeMode;
  readonly rtlReloadPending: boolean;
  hydratePreferences: () => Promise<void>;
  setAppLanguage: (
    language: AppLanguage,
    options?: {
      readonly syncBackend?: boolean;
      readonly allowNativeReload?: boolean;
    },
  ) => Promise<void>;
  applyServerLanguageFallback: (language: AppLanguage) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
}

let hydrationPromise: Promise<void> | null = null;

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  hydrated: false,
  appLanguage: DEFAULT_APP_LANGUAGE,
  hasExplicitLanguageChoice: false,
  themeMode: 'system',
  rtlReloadPending: false,

  async hydratePreferences() {
    if (get().hydrated) {
      return;
    }
    if (hydrationPromise) {
      await hydrationPromise;
      return;
    }
    hydrationPromise = (async () => {
      const [storedLang, storedTheme] = await Promise.all([
        preferencesStorage.getAppLanguage(),
        preferencesStorage.getThemeMode(),
      ]);
      const hasExplicit = storedLang === 'ar' || storedLang === 'en';
      const effectiveLanguage = storedLang ?? DEFAULT_APP_LANGUAGE;
      const effectiveTheme = storedTheme ?? 'system';

      await setI18nAppLanguage(effectiveLanguage);
      const rtlStatus = syncNativeRtlPreference(effectiveLanguage);
      apiClient.setLanguageProvider(() => get().appLanguage);

      set({
        hydrated: true,
        appLanguage: effectiveLanguage,
        hasExplicitLanguageChoice: hasExplicit,
        themeMode: effectiveTheme,
        rtlReloadPending: rtlStatus.reloadRequiredForNativeFlip,
      });

      if (rtlStatus.reloadRequiredForNativeFlip) {
        await applyDirectionAndReloadIfNeeded(effectiveLanguage);
      }
    })().finally(() => {
      hydrationPromise = null;
    });

    await hydrationPromise;
  },

  async setAppLanguage(language, options) {
    await preferencesStorage.setAppLanguage(language);
    await setI18nAppLanguage(language);
    const rtlStatus = syncNativeRtlPreference(language);
    set({
      appLanguage: language,
      hasExplicitLanguageChoice: true,
      rtlReloadPending: rtlStatus.reloadRequiredForNativeFlip,
    });
    if (options?.syncBackend !== false && authApi.isConfigured()) {
      try {
        await authApi.updateLanguagePreference(language);
      } catch {
        // If unauthenticated before sign-in, language syncs automatically on POST /api/v1/auth/google/session
      }
    }
    if (options?.allowNativeReload !== false && rtlStatus.reloadRequiredForNativeFlip) {
      await applyDirectionAndReloadIfNeeded(language);
    }
  },

  async applyServerLanguageFallback(language) {
    if (get().hasExplicitLanguageChoice) {
      return;
    }
    await preferencesStorage.setAppLanguage(language);
    await setI18nAppLanguage(language);
    const rtlStatus = syncNativeRtlPreference(language);
    set({
      appLanguage: language,
      hasExplicitLanguageChoice: true,
      rtlReloadPending: rtlStatus.reloadRequiredForNativeFlip,
    });
    if (rtlStatus.reloadRequiredForNativeFlip) {
      await applyDirectionAndReloadIfNeeded(language);
    }
  },

  async setThemeMode(mode) {
    await preferencesStorage.setThemeMode(mode);
    set({ themeMode: mode });
  },
}));
