import { Redirect, Stack } from 'expo-router';
import React, { useEffect } from 'react';

import { resolveRouteRedirect, useAuth } from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';

export default function ProtectedAppGroupLayout(): React.JSX.Element | null {
  const { status, session } = useAuth();
  const hasExplicitLanguageChoice = usePreferencesStore(
    (s) => s.hasExplicitLanguageChoice,
  );
  const bindUser = useStudentWorkspaceStore((s) => s.bindUser);
  const sessionUid = status === 'authenticated' ? (session?.uid ?? null) : null;

  useEffect(() => {
    bindUser(sessionUid);
  }, [bindUser, sessionUid]);

  const redirectTarget = resolveRouteRedirect({
    authStatus: status,
    zone: 'app_group',
    hasExplicitLanguageChoice,
    onboardingCompleted: session?.onboardingCompleted ?? false,
    photoStepCompleted: session?.photoStepCompleted ?? false,
  });

  if (redirectTarget !== null) {
    return <Redirect href={redirectTarget} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="profile" options={{ animation: 'none' }} />
      <Stack.Screen name="photo" />
      <Stack.Screen name="assistant" />
    </Stack>
  );
}
