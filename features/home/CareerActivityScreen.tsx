import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AppHeader,
  AppText,
  LoadingSkeleton,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors } from '@/styles/tokens';
import {
  activityRepository,
  earnedBadges,
  questions,
  quizScore,
  scenarios,
  type Action,
} from './careerActivities';

const repo = activityRepository(AsyncStorage);
type Mode = 'workplaceLab' | 'careerPlay' | 'rewards' | 'virtualWorkspace';
export function CareerActivityScreen({ mode }: { mode: Mode }) {
  const { session } = useAuth();
  return session?.uid ? (
    <Activity key={`${session.uid}:${mode}`} owner={session.uid} mode={mode} />
  ) : null;
}
function Activity({ mode, owner }: { mode: Mode; owner: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { isRTL, textAlignStart } = useAppLocale();
  const l = isRTL ? 1 : 0;
  const c = (en: string, ar: string) => (isRTL ? ar : en);
  const [draft, setDraft] = useState('');
  const [labIndex, setLabIndex] = useState(0);
  const qc = useQueryClient();
  const key = ['career-activities-v1', owner];
  const query = useQuery({ queryKey: key, queryFn: () => repo.load(owner) });
  const change = useMutation({
    mutationFn: (a: Action) => repo.save(owner, a),
    onSuccess: (state, action) => {
      qc.setQueryData(key, state);
      if (action.type === 'add') setDraft('');
    },
  });
  const state = query.data;
  const q = scenarios[labIndex]!;
  const n = state?.quiz.length ?? 0;
  const question = questions[n];
  const locked = change.isPending;
  const badges = [
    [
      c('Workplace explorer', 'مستكشف بيئة العمل'),
      c('Practise all workplace scenarios.', 'تدرّب على جميع مواقف العمل.'),
    ],
    [
      c('Career player', 'مشارك في التحديات'),
      c('Finish one career quiz.', 'أكمل اختباراً مهنياً.'),
    ],
    [
      c('Perfect round', 'جولة كاملة'),
      c(
        'Answer every question correctly in one round.',
        'أجب عن جميع الأسئلة بشكل صحيح في جولة واحدة.',
      ),
    ],
  ] as const;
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
                label={c('View rewards', 'عرض المكافآت')}
                onPress={() => router.push('/(app)/rewards')}
              />
            )}
          </>
        )}
        {state && mode === 'careerPlay' && (
          <>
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
                  label={c('View rewards', 'عرض المكافآت')}
                  onPress={() => router.push('/(app)/rewards')}
                />
              </>
            )}
          </>
        )}
        {state && mode === 'rewards' && (
          <>
            <AppText muted>
              {c(
                'Practice badges reflect your activity on this device.',
                'تعكس الشارات نشاطك التدريبي على هذا الجهاز.',
              )}
            </AppText>
            {badges.map(([name, desc], i) => (
              <View
                key={name}
                style={{
                  gap: 4,
                  padding: 14,
                  backgroundColor: masariColors.surfaceSubtle,
                  borderRadius: 12,
                }}
              >
                <AppText variant="subtitle">{name}</AppText>
                <AppText>{desc}</AppText>
                <AppText weight="700">
                  {earnedBadges(state)[i]
                    ? c('Earned', 'مكتسبة')
                    : c('Not earned yet', 'لم تُكتسب بعد')}
                </AppText>
              </View>
            ))}
            <SecondaryButton
              label={t('mustaqbali.nav.workplaceLab')}
              onPress={() => router.push('/(app)/workplace-lab')}
            />
            <SecondaryButton
              label={t('mustaqbali.nav.careerPlay')}
              onPress={() => router.push('/(app)/career-play')}
            />
          </>
        )}
        {state && mode === 'virtualWorkspace' && (
          <>
            <AppText muted>
              {c(
                'Keep a private checklist of your next career tasks on this device.',
                'احتفظ بقائمة شخصية لمهامك المهنية التالية على هذا الجهاز.',
              )}
            </AppText>
            <AppText weight="700">{c('New task', 'مهمة جديدة')}</AppText>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              editable={!locked}
              maxLength={240}
              accessibilityLabel={c('New task', 'مهمة جديدة')}
              placeholder={c(
                'Example: Review my CV',
                'مثال: مراجعة سيرتي الذاتية',
              )}
              style={{
                padding: 12,
                color: masariColors.textPrimary,
                textAlign: textAlignStart,
                borderWidth: 1,
                borderColor: masariColors.borderStrong,
                borderRadius: 12,
              }}
            />
            <PrimaryButton
              disabled={locked || !draft.trim()}
              label={c('Add task', 'إضافة مهمة')}
              onPress={() =>
                change.mutate({ type: 'add', id: randomUUID(), title: draft })
              }
            />
            <AppText>
              {c('Completed', 'مكتملة')}:{' '}
              {state.tasks.filter((task) => task.done).length}/
              {state.tasks.length}
            </AppText>
            {state.tasks.map((task) => (
              <View key={task.id} style={{ gap: 6 }}>
                <SecondaryButton
                  label={task.title}
                  icon={task.done ? 'checkbox-outline' : 'square-outline'}
                  accessibilityLabel={`${task.title}, ${task.done ? c('completed', 'مكتملة') : c('not completed', 'غير مكتملة')}`}
                  disabled={locked}
                  onPress={() => change.mutate({ type: 'toggle', id: task.id })}
                />
                <SecondaryButton
                  compact
                  destructive
                  label={c('Remove', 'إزالة')}
                  accessibilityLabel={`${c('Remove', 'إزالة')} ${task.title}`}
                  disabled={locked}
                  onPress={() => change.mutate({ type: 'delete', id: task.id })}
                />
              </View>
            ))}
          </>
        )}
      </View>
    </ScreenContainer>
  );
}
