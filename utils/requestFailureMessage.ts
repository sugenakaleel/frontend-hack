import type { AppLanguage } from '../types/i18n.ts';

export function requestFailureMessage(language: AppLanguage): string {
  return language === 'ar'
    ? 'تعذّر إكمال الطلب الآن. يُرجى المحاولة بعد قليل.'
    : 'Something went wrong. Please try again in a moment.';
}
