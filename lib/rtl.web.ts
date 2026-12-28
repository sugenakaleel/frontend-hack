import { computeAppLocaleMetadata, computeRtlSyncPlan } from './rtlCore';
import type { AppLanguage } from '@/types/i18n';

export type { RtlSyncResult } from './rtlCore';

export function getAppLocaleMetadata(language: AppLanguage) {
  return computeAppLocaleMetadata(language, language === 'ar', false);
}

export function syncNativeRtlPreference(language: AppLanguage) {
  const rtl = language === 'ar';
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }
  return computeRtlSyncPlan(language, rtl);
}

export async function applyDirectionAndReloadIfNeeded(language: AppLanguage) {
  return syncNativeRtlPreference(language);
}
