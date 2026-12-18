import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  PrimaryButton,
  FilterChip,
  SecondaryButton,
  ScreenContainer,
} from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { StudyInput, StudySetup } from '@/features/learning/StudySetup';
import { useLearningCopy } from '@/features/learning/learningCopy';
import { lessonRoute, nextLesson } from '@/features/learning/lessonNavigation';
import { CourseChat } from '@/features/learning/CourseChat';
import { CourseStudio } from '@/features/learning/CourseStudio';
import { useLessonVisit } from '@/features/learning/lessonVisit';
import { taskProgress } from '@/features/learning/learningProgress';
import { learningApi, type Detail, type Week } from '@/services/learningApi';

function WeekPlan({
  plan,
  current,
  onUpdate,
}: {
  plan: Week;
  current: boolean;
  onUpdate: (
    task: string,
    status: string,
    note: string,
    actualMinutes?: number,
  ) => void;
}) {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const theme = useAppTheme();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [actualMinutes, setActualMinutes] = useState<Record<string, string>>({});
  return (
    <View style={{ gap: 8 }}>
      <AppText weight="700">
        {t('study.week', { n: plan.week_number })} · {plan.theme}
      </AppText>
      {plan.welcome_message ? (
        <AppText muted>{plan.welcome_message}</AppText>
      ) : null}
      {!!plan.skill_targets?.length && <AppText weight="600">{locale.language === 'ar' ? 'أكمل مهام الأسبوع المطلوبة لاكتساب: ' : 'Complete the required weekly tasks to earn: '}{plan.skill_targets.map(s => s.skill_name).join(' · ')}</AppText>}
      {plan.tasks.map((task) => (
        <View
          key={task.task_id}
          style={{
            padding: 14,
            gap: 5,
            borderRadius: 14,
            backgroundColor: theme.colors.surfaceMuted,
          }}
        >
          <AppText variant="caption">
            {task.date} · {t('study.minutes', { n: task.estimated_minutes })}
          </AppText>
          <AppText weight="600">{task.title}</AppText>
          <AppText variant="caption" muted>{task.optional ? (locale.language === 'ar' ? 'اختياري' : 'Optional') : (locale.language === 'ar' ? 'مطلوب' : 'Required')}</AppText>
          {task.description ? <AppText>{task.description}</AppText> : null}
          <AppText>{task.expected_outcome}</AppText>
          <AppText variant="caption">{t(`study.${task.status}`)}</AppText>
          {current && task.status !== 'completed' ? (
            <>
              <StudyInput
                label={t('study.feedback')}
                value={notes[task.task_id] ?? task.note ?? ''}
                change={(value) =>
                  setNotes((previous) => ({
                    ...previous,
                    [task.task_id]: value,
                  }))
                }
              />
              <StudyInput
                numeric
                label={t('study.actualMinutes')}
                value={
                  actualMinutes[task.task_id] ??
                  (task.actual_minutes ? String(task.actual_minutes) : '')
                }
                change={(value) =>
                  setActualMinutes((previous) => ({
                    ...previous,
                    [task.task_id]: value,
                  }))
                }
              />
              <View
                style={{
                  flexDirection: locale.rowDirection,
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                {['in_progress', 'completed', 'deferred']
                  .filter((status) => status !== task.status)
                  .map((status) => (
                    <SecondaryButton
                      key={status}
                      compact
                      label={t(`study.${status}`)}
                      onPress={() => {
                        const rawMinutes = actualMinutes[task.task_id] ?? '';
                        const parsedMinutes = Number(rawMinutes);
                        onUpdate(
                          task.task_id,
                          status,
                          notes[task.task_id] ?? task.note ?? '',
                          rawMinutes.trim() &&
                            Number.isFinite(parsedMinutes) &&
                            parsedMinutes >= 0
                            ? Math.min(1440, parsedMinutes)
                            : undefined,
                        );
                      }}
                    />
                  ))}
              </View>
            </>
          ) : null}
        </View>
      ))}
    </View>
  );
}
function JourneyDetail({
  owner,
  id,
}: {
  owner: string;
  id: string;
}) {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const theme = useAppTheme();
  const client = useQueryClient();
  const key = ['study', owner, id];
  const q = useQuery({
    queryKey: key,
    queryFn: () => learningApi.get(id),
    refetchInterval: (q) =>
      q.state.data?.status === 'active' &&
      ['queued', 'generating'].includes(q.state.data.generation_status)
        ? 3500
        : false,
  });
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const params = useLocalSearchParams<{tab?: string; topic?: string; prompt?: string}>();
  const [tab, setTab] = useState<'curriculum'|'chat'|'studio'>(params.tab === 'chat' || params.tab === 'studio' ? params.tab : 'curriculum');
  const [panel, setPanel] = useState<'week'|'curriculum'|'activity'>('curriculum');
  const [topicScope, setTopicScope] = useState(params.tab === 'chat' ? params.topic : undefined);
  const [studioTopic, setStudioTopic] = useState(params.tab === 'studio' ? params.topic : undefined);
  const ar = locale.language === 'ar';
  const router = useRouter();
  const copy = useLearningCopy();
  const visit = useLessonVisit(owner).data;
  const [editing, setEditing] = useState(false);
  const change = useMutation({
    mutationFn: (work: () => Promise<Detail>) => work(),
    onSuccess: (r) => {
      client.setQueryData(key, r);
      void client.invalidateQueries({ queryKey: ['study-journeys', owner] });
      void client.invalidateQueries({ queryKey: ['skills-passport', owner] });
    },
  });
  const j = q.data;
  if (!j) {
    return (
      <View
        style={{
          padding: 20,
          gap: 12,
          alignItems: 'center',
          borderRadius: 20,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        {q.isPending ? (
          <>
            <ActivityIndicator color={theme.colors.accent} />
            <AppText>{t('study.loading')}</AppText>
          </>
        ) : (
          <>
            <AppText variant="subtitle">{t('study.loadFailedTitle')}</AppText>
            <AppText muted style={{ textAlign: 'center' }}>
              {t('study.loadFailedBody')}
            </AppText>
            <SecondaryButton
              icon="refresh-outline"
              label={t('study.retry')}
              loading={q.isRefetching}
              onPress={() => void q.refetch()}
            />
          </>
        )}
      </View>
    );
  }
  if (editing)
    return (
      <StudySetup
        key={`preferences-${id}`}
        owner={owner}
        initial={j}
        onOpen={() => setEditing(false)}
      />
    );
  const progress = taskProgress([
    ...j.history,
    ...(j.current_week ? [j.current_week] : []),
  ]);
  const complete = j.course_progress?.is_complete;
  const next = !complete && nextLesson(j, visit);
  return (
    <>
      <View
        style={{
          padding: 20,
          gap: 8,
          borderRadius: 22,
          backgroundColor: theme.colors.surfaceMuted,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <AppText variant="caption" muted weight="600">
          {t('study.journeyEyebrow')}
        </AppText>
        <AppText variant="heading">{j.career_goal}</AppText>
        {j.course_progress && <AppText>{t('study.lessonCount', j.course_progress)}</AppText>}
        {complete && <AppText weight="700">{t('study.courseComplete')}</AppText>}
        <AppText muted>
          {[
            t(`study.${j.preferences.proficiency}`),
            ...j.preferences.preferences,
            ...j.preferences.focus_areas.map((value) =>
              t(`study.${value}`, { defaultValue: value }),
            ),
          ].join(' · ')}
        </AppText>
        {next && <PrimaryButton icon="book-outline" label={`${copy[next.action]}: ${next.topic.title}`} onPress={() => router.push(lessonRoute(id,next.topic.id))} />}
      </View>
      <View style={{ flexDirection: locale.rowDirection, gap: 8, flexWrap: 'wrap' }}>
        {(['curriculum','chat','studio'] as const).map((v, i) => <FilterChip key={v} selected={tab === v} label={[t('study.curriculum'), ar ? 'المحادثة' : 'Chat', ar ? 'الاستوديو' : 'Studio'][i]!} onPress={() => { if (v === 'studio') setStudioTopic(undefined); setTab(v); }} />)}
      </View>
      {tab === 'chat' && (j.curriculum ? <>
        {topicScope && <SecondaryButton compact label={ar ? 'محادثة الدورة كاملة' : 'Switch to whole course'} onPress={() => setTopicScope(undefined)} />}
        <CourseChat owner={owner} jid={id} topicId={topicScope} initialPrompt={params.prompt} />
      </> : <AppText muted>{t('study.preparing')}</AppText>)}
      {tab === 'studio' && <CourseStudio owner={owner} journey={j} initialTopic={studioTopic} />}
      {tab === 'curriculum' && <>
      <View style={{ flexDirection: locale.rowDirection, gap: 8, flexWrap:'wrap' }}>
        {(['curriculum','week','activity'] as const).map((v,i)=><FilterChip key={v} selected={panel===v} label={[ar ? 'الوحدات' : 'Modules',t('study.currentWeek'),t('study.history')][i]!} onPress={()=>setPanel(v)}/>)}
      </View>
      {panel==='activity' && <>
      <View
        style={{
          padding: 18,
          gap: 10,
          borderRadius: 18,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <AppText variant="subtitle" weight="700">
          {t('study.progress')}
        </AppText>
        {progress.total ? (
          <>
            <AppText>
              {t('study.progressSummary', {
                completed: progress.completed,
                total: progress.total,
              })}
            </AppText>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 0,
                max: progress.total,
                now: progress.completed,
              }}
              style={{
                height: 8,
                borderRadius: 4,
                backgroundColor: theme.colors.border,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${(progress.completed / progress.total) * 100}%`,
                  height: '100%',
                  backgroundColor: theme.colors.accent,
                }}
              />
            </View>
          </>
        ) : (
          <AppText muted>{t('study.noProgress')}</AppText>
        )}
      </View>
      <View
        style={{
          padding: 18,
          gap: 12,
          borderRadius: 18,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <AppText variant="subtitle" weight="700">
          {t('study.availability')}
        </AppText>
        <AppText>{t('study.dailyHoursSummary', { n: j.preferences.daily_hours })}</AppText>
        <View
          style={{
            flexDirection: locale.rowDirection,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <SecondaryButton
            style={{ flexGrow: 1 }}
            icon="create-outline"
            label={t('study.editPreferences')}
            disabled={change.isPending}
            onPress={() => setEditing(true)}
          />
          <SecondaryButton
            style={{ flexGrow: 1 }}
            icon={j.status === 'active' ? 'pause-outline' : 'play-outline'}
            label={t(j.status === 'active' ? 'study.pause' : 'study.resume')}
            loading={change.isPending}
            onPress={() =>
              change.mutate(() =>
                learningApi.patch(id, {
                  status: j.status === 'active' ? 'paused' : 'active',
                }),
              )
            }
          />
        </View>
      </View>
      </>}
      {change.isError ? (
        <AppText accessibilityRole="alert" style={{ color: theme.colors.statusDanger }}>
          {t('study.updateFailed')}
        </AppText>
      ) : null}
      {(panel==='week' || (!j.curriculum && panel==='curriculum')) && (
      <View
        style={{
          padding: 18,
          gap: 14,
          borderRadius: 18,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <AppText variant="subtitle" weight="700">
          {t('study.currentWeek')}
        </AppText>
        {j.current_week ? (
          <WeekPlan
            plan={j.current_week}
            current={j.status === 'active' && !change.isPending}
            onUpdate={(task, status, note, actualMinutes) =>
              change.mutate(() =>
                learningApi.progress(
                  id,
                  j.current_week!.week_number,
                  task,
                  status,
                  note,
                  actualMinutes,
                ),
              )
            }
          />
        ) : complete ? (
          <AppText muted>{t('study.courseComplete')}</AppText>
        ) : j.generation_status === 'failed' && j.status === 'active' ? (
          <View
            style={{
              padding: 16,
              gap: 10,
              borderRadius: 14,
              backgroundColor: theme.colors.statusDangerBg,
              borderWidth: 1,
              borderColor: theme.colors.statusDanger,
            }}
          >
            <View
              style={{
                flexDirection: locale.rowDirection,
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Ionicons
                name="alert-circle-outline"
                size={20}
                color={theme.colors.statusDanger}
              />
              <AppText weight="700" style={{ color: theme.colors.statusDanger }}>
                {t('study.generationFailedTitle')}
              </AppText>
            </View>
            <AppText>{t('study.generationFailedBody')}</AppText>
            <PrimaryButton
              icon="refresh-outline"
              label={t('study.retryGeneration')}
              loading={change.isPending}
              onPress={() => change.mutate(() => learningApi.retry(id))}
            />
          </View>
        ) : (
          <View
            style={{
              flexDirection: locale.rowDirection,
              alignItems: 'center',
              gap: 10,
              padding: 14,
              borderRadius: 14,
              backgroundColor: theme.colors.surfaceMuted,
            }}
          >
            {j.status === 'active' ? (
              <ActivityIndicator color={theme.colors.accent} />
            ) : (
              <Ionicons
                name="pause-circle-outline"
                size={22}
                color={theme.colors.textSecondary}
              />
            )}
            <AppText muted>
              {t(
                j.status === 'paused'
                  ? 'study.paused'
                  : 'study.preparing',
              )}
            </AppText>
          </View>
        )}
      </View>
      )}
      {panel==='curriculum' && j.curriculum ? (
        <>
          <AppText variant="subtitle" weight="700">
            {t('study.curriculum')}
          </AppText>
          {j.curriculum.modules.map((m, i) => (
            <View key={m.id} style={{ gap: 8 }}>
              <SecondaryButton
                label={t('study.moduleButton', {
                  number: i + 1,
                  title: m.title,
                  count: m.topics.length,
                })}
                icon={
                  expandedModules.includes(m.id)
                    ? 'chevron-up'
                    : 'chevron-down'
                }
                onPress={() => {
                  setExpandedModules((items) =>
                    items.includes(m.id)
                      ? items.filter((item) => item !== m.id)
                      : [...items, m.id],
                  );
                }}
              />
              {expandedModules.includes(m.id) ? (
                <>
                  <AppText>{m.description}</AppText>
                  {m.topics.map((tp, topicIndex) => (
                    <View key={tp.id} style={{ gap: 8 }}>
                      <SecondaryButton
                        compact
                        label={t('study.lessonButton', {
                          number: topicIndex + 1,
                          title: tp.title,
                        })}
                        icon="book-outline"
                        onPress={() => router.push(lessonRoute(id,tp.id))}
                      />
                    </View>
                  ))}
                  <AppText>{m.assessment}</AppText>
                </>
              ) : null}
            </View>
          ))}
          <AppText weight="600">{t('study.capstones')}</AppText>
          {j.curriculum.capstone_projects.map((p, i) => (
            <AppText key={i}>• {p}</AppText>
          ))}
        </>
      ) : null}
      {panel==='activity' ? (
        <>
          {j.history.map((w) => (
            <WeekPlan
              key={w.week_number}
              plan={w}
              current={false}
              onUpdate={() => {}}
            />
          ))}
          {!!j.course_earned_skills?.length && <AppText weight="700">{ar ? 'المهارات المكتسبة في الدورة' : 'Skills earned in this course'}</AppText>}
          {j.course_earned_skills?.map(s => <AppText key={`${s.week_number}:${s.topic_id}`}>{s.skill_name} · {t('study.week', { n: s.week_number })}</AppText>)}
          {!j.history.length && !j.course_earned_skills?.length ? (
            <AppText>{t('study.none')}</AppText>
          ) : null}
        </>
      ) : null}
      </>}
    </>
  );
}
export default function LearningJourney() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const { t } = useTranslation();
  const theme = useAppTheme();

  return (
    <ScreenContainer
      scrollable
      contentStyle={{
        gap: 18,
        maxWidth: 700,
        width: '100%',
        alignSelf: 'center',
      }}
    >

        <View style={{ alignItems: 'flex-start' }}>
          <SecondaryButton
            compact
            icon="arrow-back"
            label={t('study.back')}
            style={{ backgroundColor: theme.colors.surface }}
            onPress={() => router.back()}
          />
        </View>
      {session?.uid ? (
        id ? (
          <JourneyDetail
            key={`${session.uid}:${id}`}
            owner={session.uid}
            id={id}
          />
        ) : (
          <StudySetup
            key={session.uid}
            owner={session.uid}
            onOpen={(jid) =>
              router.replace({
                pathname: '/(app)/learning-journey',
                params: { id: jid },
              })
            }
          />
        )
      ) : null}
    </ScreenContainer>
  );
}
