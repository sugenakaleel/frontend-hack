import React, { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { z } from 'zod';
import { AppText, SecondaryButton } from '@/components/ui';
import { apiClient, ApiClientError } from '@/services/apiClient';

const count = z.number().int().nonnegative();
const details = z.object({ name: z.string().nullable(), language: z.string(), status: z.string(), joined: z.string(), last_sign_in: z.string(), sign_ins: count, onboarding: z.string().nullable(), courses: count, completed_courses: count, failed_plans: count, lessons_earned: count, coach_exchanges: count });

export function UserDetails({ id, onBack }: { id: string; onBack: () => void }) {
  const [attempt, setAttempt] = useState(0);
  return <DetailRequest key={attempt} id={id} onBack={onBack} retry={() => setAttempt(n => n + 1)} />;
}

function DetailRequest({ id, onBack, retry }: { id: string; onBack: () => void; retry: () => void }) {
  const [user, setUser] = useState<z.infer<typeof details> | null>(null);
  const [error, setError] = useState('');
  useFocusEffect(useCallback(() => {
    const abort = new AbortController();
    setError(''); setUser(null);
    void apiClient.request<unknown>(`/api/v1/admin/users/${encodeURIComponent(id)}`, { signal: abort.signal })
      .then(raw => { if (!abort.signal.aborted) setUser(details.parse(raw)); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof ApiClientError && e.status === 404 ? 'These account details are not available.' : 'Could not load account details. Please try again.'); });
    return () => abort.abort();
  }, [id]));
  return <View style={{ gap: 12 }}>
    <SecondaryButton label="Back to user list" onPress={onBack} />
    {error ? <><AppText accessibilityRole="alert">{error}</AppText><SecondaryButton label="Retry" onPress={retry} /></> : !user ? <ActivityIndicator accessibilityLabel="Loading account details" /> : <>
      <AppText variant="title" weight="700" accessibilityRole="header">{user.name || 'Unnamed account'}</AppText>
      <AppText>Account: {user.status} · Language: {user.language.toUpperCase()}</AppText>
      <AppText>Joined: {new Date(user.joined).toLocaleDateString()}</AppText>
      <AppText>Last sign-in: {new Date(user.last_sign_in).toLocaleString()} · {user.sign_ins} sign-ins</AppText>
      <AppText>Profile setup: {(user.onboarding || 'not started').replaceAll('_', ' ')}</AppText>
      <AppText variant="subtitle" weight="700">Learning progress</AppText>
      <AppText>{user.completed_courses} of {user.courses} courses completed · {user.lessons_earned} lessons earned</AppText>
      {user.failed_plans > 0 && <AppText>{user.failed_plans} course plans need another generation attempt.</AppText>}
      <AppText>AI Coach: {user.coach_exchanges} saved exchanges in total.</AppText>
    </>}
  </View>;
}
