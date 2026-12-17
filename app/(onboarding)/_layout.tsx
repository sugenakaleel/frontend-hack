import { Redirect, Stack, usePathname } from 'expo-router';
import React from 'react';

import { resolveRouteRedirect, useAuth } from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';

export default function OnboardingGroupLayout(): React.JSX.Element | null {
  const { status, session } = useAuth();
  const pathname = usePathname();
  const hasExplicitLanguageChoice = usePreferencesStore(
    (s) => s.hasExplicitLanguageChoice,
  );
  const isPhotoScreen = pathname.endsWith('/photo');

  const redirectTarget = resolveRouteRedirect({
    authStatus: status,
    zone: isPhotoScreen ? 'photo_screen' : 'onboarding_group',
    hasExplicitLanguageChoice,
    onboardingCompleted: session?.onboardingCompleted ?? false,
    photoStepCompleted: session?.photoStepCompleted ?? false,
  });

  if (redirectTarget !== null) {
    return <Redirect href={redirectTarget} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="setup" />
      <Stack.Screen name="manual" />
      <Stack.Screen name="photo" />
    </Stack>
  );
}
