import { QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '@/features/auth/context/AuthContext';
import { useAppTheme } from '@/hooks/useAppTheme';
import { ensureI18nInitialized } from '@/lib/i18n';
import { createAppQueryClient } from '@/lib/queryClient';
import { usePreferencesStore } from '@/store/usePreferencesStore';

function ThemedStatusBar(): React.JSX.Element {
  const theme = useAppTheme();
  return <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />;
}

export interface AppProvidersProps {
  readonly children: React.ReactNode;
}

export function AppProviders({ children }: AppProvidersProps): React.JSX.Element {
  const [queryClient] = useState(createAppQueryClient);
  const [i18nInstance] = useState(() => ensureI18nInitialized());
  const hydratePreferences = usePreferencesStore((state) => state.hydratePreferences);

  useEffect(() => {
    void hydratePreferences();
  }, [hydratePreferences]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <I18nextProvider i18n={i18nInstance}>
          <AuthProvider>
            <ThemedStatusBar />
            {children}
          </AuthProvider>
        </I18nextProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
