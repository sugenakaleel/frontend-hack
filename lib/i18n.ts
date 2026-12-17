import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { translationResources } from '@/locales';
import type { AppLanguage } from '@/types/i18n';

export const DEFAULT_APP_LANGUAGE: AppLanguage = 'en';

let initialized = false;

export function ensureI18nInitialized(initialLanguage: AppLanguage = DEFAULT_APP_LANGUAGE): typeof i18n {
  if (!initialized && !i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: translationResources,
      lng: initialLanguage,
      fallbackLng: DEFAULT_APP_LANGUAGE,
      defaultNS: 'common',
      ns: ['common'],
      interpolation: {
        escapeValue: false,
      },
    });
    initialized = true;
  }
  return i18n;
}

export async function setI18nAppLanguage(language: AppLanguage): Promise<void> {
  const instance = ensureI18nInitialized(language);
  if (instance.language !== language) {
    await instance.changeLanguage(language);
  }
}

export { i18n };
