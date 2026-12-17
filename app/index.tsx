import { Redirect } from 'expo-router';
import React from 'react';

import { resolveRouteRedirect, useAuth } from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';

export default function IndexGateRoute(): React.JSX.Element | null {
  const { status, session } = useAuth();
  const hasExplicitLanguageChoice = usePreferencesStore(
    (s) => s.hasExplicitLanguageChoice,
  );
  const target = resolveRouteRedirect({
    authStatus: status,
    zone: 'root_index',
    hasExplicitLanguageChoice,
    onboardingCompleted: session?.onboardingCompleted ?? false,
    photoStepCompleted: session?.photoStepCompleted ?? false,
  });

  if (target === null) {
    return null;
  }

  return <Redirect href={target} />;
}
