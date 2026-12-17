import { useMemo } from 'react';

import { getAppLocaleMetadata } from '@/lib/rtl';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import type { AppLocaleMetadata } from '@/types/i18n';

export function useAppLocale(): AppLocaleMetadata {
  const appLanguage = usePreferencesStore((state) => state.appLanguage);
  return useMemo(() => getAppLocaleMetadata(appLanguage), [appLanguage]);
}
