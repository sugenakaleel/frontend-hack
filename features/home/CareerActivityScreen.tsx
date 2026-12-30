import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  AppHeader,
  AppText,
  LoadingSkeleton,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useAppLocale } from '@/hooks/useAppLocale';
import {
  activityRepository,
  questions,
  quizScore,
  scenarios,
  type Action,
  type ActivityRewardKind,
} from './careerActivities';
import { RewardsGameZoneView } from './RewardsGameZoneView';
import { VirtualWorkplaceView } from './VirtualWorkplaceView';

const repo = activityRepository(AsyncStorage);
type Mode = 'workplaceLab' | 'careerPlay' | 'rewards' | 'virtualWorkspace';

export async function awardEligibleActivityEnergy(
  owner: string,
  qc: QueryClient,
  params: {
    activityId: string;
    kind: Exclude<ActivityRewardKind, 'game_win' | 'game_entry' | 'office_purchase'>;
    titleEn: string;
    titleAr: string;
    energyAmount?: number;
  },
): Promise<void> {
  if (!owner || !params.activityId) return;
  const next = await repo.save(owner, {
    type: 'awardEnergy',
    ...params,
  });
  qc.setQueryData(['career-activities-v1', owner], next);
}

export function CareerActivityScreen({ mode }: { mode: Mode }) {
  const { session } = useAuth();
  return session?.uid ? (
    <Activity key={`${session.uid}:${mode}`} owner={session.uid} mode={mode} />
  ) : null;
}

function Activity({ mode, owner }: { mode: Mode; owner: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { isRTL } = useAppLocale();
  const l = isRTL ? 1 : 0;
  const c = (en: string, ar: string) => (isRTL ? ar : en);
  const [labIndex, setLabIndex] = useState(0);
  const qc = useQueryClient();
  const key = ['career-activities-v1', owner];
  const query = useQuery({ queryKey: key, queryFn: () => repo.load(owner) });
  const change = useMutation({
    mutationFn: (a: Action) => repo.save(owner, a),
    onSuccess: (nextState) => {
      qc.setQueryData(key, nextState);
    },
  });
  const state = query.data;
  const q = scenarios[labIndex]!;
  const n = state?.quiz.length ?? 0;
  const question = questions[n];
  const locked = change.isPending;

  return (
    <ScreenContainer scrollable>
      <AppHeader
        title={t(`mustaqbali.nav.${mode}`)}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(app)')
        }
        backLabel={c('Back', 'رجوع')}
      />
      <View style={{ gap: 14, paddingVertical: 18 }}>
        {query.isPending && <LoadingSkeleton rows={3} />}
        {query.isError && (
          <SecondaryButton
            label={c(
              'Could not load your progress. Retry',
              'تعذّر تحميل تقدمك. أعد المحاولة',
            )}
            onPress={() => void query.refetch()}
          />
        )}
        {change.isError && (
          <AppText accessibilityRole="alert">
            {c(
              'Not saved. Try that action again.',
              'لم يتم الحفظ. حاول مرة أخرى.',
            )}
          </AppText>
        )}

        {state && mode === 'workplaceLab' && (
          <>
            <StatusBadge
              label={c(
                `Play Energy: ${state.playEnergy} ⚡ (+1⚡ per new scenario)`,
                `طاقة اللعب: ${state.playEnergy} ⚡ (+1⚡ لكل موقف جديد)`,
              )}
              tone="primary"
              icon="flash-outline"
            />
            <AppText muted>
              {c(
                'Choose how you would respond, then compare your decision with the feedback.',
                'اختر كيف ستتصرف ثم قارن قرارك بالملاحظات.',
              )}
            </AppText>
            <AppText>
              {c('Scenario', 'موقف')} {labIndex + 1}/{scenarios.length}
            </AppText>
            <AppText variant="subtitle">{q.prompt[l]}</AppText>
            {q.choices.map((choice, i) => (
              <SecondaryButton
                key={i}
                disabled={locked}
                icon={
                  state.lab[q.id] === i ? 'radio-button-on' : 'radio-button-off'
                }
                label={choice[l]}
                onPress={() =>
                  change.mutate({ type: 'lab', id: q.id, answer: i })
                }
              />
            ))}
            {state.lab[q.id] !== undefined && (
              <AppText accessibilityLiveRegion="polite">
                {state.lab[q.id] === q.correct
                  ? c('Good choice. ', 'اختيار موفق. ')
                  : c('Consider another approach. ', 'فكّر في نهج آخر. ')}
                {q.explain[l]}
              </AppText>
            )}
            {labIndex > 0 && (
              <SecondaryButton
                label={c('Previous scenario', 'الموقف السابق')}
                onPress={() => setLabIndex(labIndex - 1)}
              />
            )}
            {labIndex < scenarios.length - 1 ? (
              <PrimaryButton
                label={c('Next scenario', 'الموقف التالي')}
                disabled={state.lab[q.id] === undefined || locked}
                onPress={() => setLabIndex(labIndex + 1)}
              />
            ) : (
              <PrimaryButton
                label={c('Open Game Zone & Rewards', 'افتح ساحة الألعاب والمكافآت')}
                onPress={() => router.push('/(app)/rewards')}
              />
            )}
          </>
        )}

        {state && mode === 'careerPlay' && (
          <>
            <StatusBadge
              label={c(
                `Play Energy: ${state.playEnergy} ⚡ (+2⚡ on round completion)`,
                `طاقة اللعب: ${state.playEnergy} ⚡ (+2⚡ عند إكمال الجولة)`,
              )}
              tone="primary"
              icon="flash-outline"
            />
            <AppText muted>
              {c(
                'Test your career skills. Each round has three questions.',
                'اختبر مهاراتك المهنية. تتكون الجولة من ثلاثة أسئلة.',
              )}
            </AppText>
            {n > 0 && (
              <AppText accessibilityLiveRegion="polite">
                {questions[n - 1]!.correct === state.quiz[n - 1]
                  ? c('Correct. ', 'صحيح. ')
                  : c('Not quite. ', 'ليست الإجابة الصحيحة. ')}
                {questions[n - 1]!.explain[l]}
              </AppText>
            )}
            {question ? (
              <>
                <AppText>
                  {c('Question', 'السؤال')} {n + 1}/{questions.length}
                </AppText>
                <AppText variant="subtitle">{question.prompt[l]}</AppText>
                {question.choices.map((choice, i) => (
                  <SecondaryButton
                    key={`${question.id}:${i}`}
                    disabled={locked}
                    label={choice[l]}
                    onPress={() =>
                      change.mutate({ type: 'quiz', index: n, answer: i })
                    }
                  />
                ))}
              </>
            ) : (
              <>
                <AppText variant="subtitle">
                  {c('Round complete', 'اكتملت الجولة')} ·{' '}
                  {quizScore(state.quiz)}/{questions.length}
                </AppText>
                <PrimaryButton
                  label={c('Play again', 'العب مرة أخرى')}
                  disabled={locked}
                  onPress={() => change.mutate({ type: 'replay' })}
                />
                <SecondaryButton
                  label={c('Open Game Zone & Rewards', 'افتح ساحة الألعاب والمكافآت')}
                  onPress={() => router.push('/(app)/rewards')}
                />
              </>
            )}
          </>
        )}

        {state && mode === 'rewards' && (
          <RewardsGameZoneView
            state={state}
            locked={locked}
            onDispatch={(action) => change.mutate(action)}
          />
        )}

        {state && mode === 'virtualWorkspace' && (
          <VirtualWorkplaceView
            state={state}
            locked={locked}
            onDispatch={(action) => change.mutate(action)}
          />
        )}
      </View>
    </ScreenContainer>
  );
}
