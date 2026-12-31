import { Redirect, Stack, usePathname } from 'expo-router';
import React from 'react';

import { resolveRouteRedirect, useAuth } from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';

export default function AuthGroupLayout(): React.JSX.Element | null {
  const { status, session } = useAuth();
  const pathname = usePathname();
  const hasExplicitLanguageChoice = usePreferencesStore(
    (s) => s.hasExplicitLanguageChoice,
  );
  const isLanguageScreen = pathname.endsWith('/language');

  const redirectTarget = resolveRouteRedirect({
    authStatus: status,
    zone: isLanguageScreen ? 'language_screen' : 'auth_group',
    hasExplicitLanguageChoice,
    onboardingCompleted: session?.onboardingCompleted ?? false,
    photoStepCompleted: session?.photoStepCompleted ?? false,
  });

  if (redirectTarget !== null) {
    return <Redirect href={redirectTarget} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="language" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
