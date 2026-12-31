import Inter_400Regular from '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf';
import Inter_500Medium from '@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf';
import Inter_600SemiBold from '@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf';
import Inter_700Bold from '@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { AppProviders } from '@/components/common';
import {
  AuthInitErrorScreen,
  shouldHoldNativeSplash,
  useAuth,
} from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';

// Hold native #FFFFFF static splash screen until minimum local auth, font & preference restoration completes.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function RootNavigationShell(): React.JSX.Element | null {
  const { status, session, retryInitialization, resetToSignIn } = useAuth();
  const adminMode = Platform.OS === 'android' && status === 'authenticated' && session?.isAdmin === true;
  const hydrated = usePreferencesStore((state) => state.hydrated);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const splashHiddenRef = useRef(false);

  const holdSplash = shouldHoldNativeSplash({
    authStatus: status,
    preferencesHydrated: hydrated,
    fontsReady: fontsLoaded || fontError !== null,
  });

  useEffect(() => {
    if (!holdSplash && !splashHiddenRef.current) {
      splashHiddenRef.current = true;
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [holdSplash]);

  if (holdSplash) {
    return null;
  }

  if (status === 'init_error') {
    return (
      <AuthInitErrorScreen
        onRetry={() => {
          void retryInitialization();
        }}
        onResetToSignIn={() => {
          void resetToSignIn();
        }}
      />
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}>
      <Stack.Protected guard={adminMode}>
        <Stack.Screen name="(admin)" />
      </Stack.Protected>
      <Stack.Protected guard={!adminMode}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(app)" />
        <Stack.Screen name="(parent)" />
        <Stack.Screen name="sample-lesson" />
        <Stack.Screen name="+not-found" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout(): React.JSX.Element {
  return (
    <AppProviders>
      <RootNavigationShell />
    </AppProviders>
  );
}
