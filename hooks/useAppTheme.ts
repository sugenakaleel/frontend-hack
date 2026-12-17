import { useMemo } from 'react';

import { getThemeTokens } from '@/styles/tokens';
import type { ThemeTokens } from '@/types/theme';

export function useAppTheme(): ThemeTokens {
  return useMemo(() => getThemeTokens('light'), []);
}
