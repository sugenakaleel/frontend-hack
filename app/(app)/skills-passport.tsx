import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/ui';
import { useAuth } from '@/features';
import { SkillsPassport } from '@/features/learning/SkillsPassport';

export default function SkillsPassportScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const { journeyId } = useLocalSearchParams<{ journeyId?: string }>();
  return (
    <ScreenContainer scrollable contentStyle={{ maxWidth: 700, width: '100%', alignSelf: 'center' }}>
      {session?.uid ? (
        <SkillsPassport key={`${session.uid}:${journeyId ?? ''}`} owner={session.uid} journeyId={journeyId} onBack={() => router.back()} />
      ) : null}
    </ScreenContainer>
  );
}
