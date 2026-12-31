import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  FilterChip,
  LessonCard,
  type LessonCardStatus,
  PrimaryButton,
  ProgressBar,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { StudyInput, StudySetup } from '@/features/learning/StudySetup';
import { useLearningCopy } from '@/features/learning/learningCopy';
import { lessonRoute, nextLesson } from '@/features/learning/lessonNavigation';
import { CourseChat } from '@/features/learning/CourseChat';
import { CourseStudio } from '@/features/learning/CourseStudio';
import { JourneyResources } from '@/features/learning/JourneyResources';
import { useLessonVisit } from '@/features/learning/lessonVisit';
import { taskProgress, topicTaskProgress } from '@/features/learning/learningProgress';
import { learningApi, type Detail, type Week } from '@/services/learningApi';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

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
  const weekStats = taskProgress([plan]);
  const weekPct = weekStats.total > 0 ? Math.round((weekStats.completed / weekStats.total) * 100) : 0;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: locale.rowDirection, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <AppText variant="subtitle" weight="700" style={{ flex: 1, textAlign: locale.textAlignStart }}>
          {t('study.week', { n: plan.week_number })} · {plan.theme}
        </AppText>
        {weekStats.total > 0 ? (
          <StatusBadge
            tone={weekStats.completed === weekStats.total ? 'success' : 'primary'}
            label={`${weekStats.completed}/${weekStats.total}`}
          />
        ) : null}
      </View>
      {weekStats.total > 0 ? (
        <ProgressBar
          value={weekPct}
          height={6}
          tone={weekStats.completed === weekStats.total ? 'success' : 'primary'}
          accessibilityLabel={plan.theme}
        />
      ) : null}
      {plan.welcome_message ? (
        <AppText muted style={{ textAlign: locale.textAlignStart }}>{plan.welcome_message}</AppText>
      ) : null}
      {!!plan.skill_targets?.length && (
        <AppText weight="600" style={{ textAlign: locale.textAlignStart }}>
          {locale.language === 'ar' ? 'أكمل مهام الأسبوع المطلوبة لاكتساب: ' : 'Complete the required weekly tasks to earn: '}
          {plan.skill_targets.map(s => s.skill_name).join(' · ')}
        </AppText>
      )}
      {plan.tasks.map((task) => (
        <View
          key={task.task_id}
          style={{
            padding: 14,
            gap: 8,
            borderRadius: masariRadii.md,
            backgroundColor: theme.colors.surfaceMuted,
            borderWidth: 1,
            borderColor: masariColors.border,
          }}
        >
          <View style={{ flexDirection: locale.rowDirection, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <AppText variant="caption" muted>
              {task.date} · {t('study.minutes', { n: task.estimated_minutes })}
            </AppText>
            <View style={{ flexDirection: locale.rowDirection, gap: 6 }}>
              <StatusBadge
                tone={task.optional ? 'neutral' : 'violet'}
                label={task.optional ? (locale.language === 'ar' ? 'اختياري' : 'Optional') : (locale.language === 'ar' ? 'مطلوب' : 'Required')}
              />
              <StatusBadge
                tone={
                  task.status === 'completed'
                    ? 'success'
                    : task.status === 'in_progress'
                      ? 'primary'
                      : task.status === 'deferred'
                        ? 'warning'
                        : 'neutral'
                }
                label={t(`study.${task.status}`)}
              />
            </View>
          </View>
          <AppText weight="700" style={{ textAlign: locale.textAlignStart }}>{task.title}</AppText>
          {task.description ? <AppText style={{ textAlign: locale.textAlignStart }}>{task.description}</AppText> : null}
          <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>{task.expected_outcome}</AppText>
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
              <View style={{ flexDirection: locale.rowDirection, flexWrap: 'wrap', gap: 6 }}>
                {(locale.isRTL
                  ? ['اختبارات الجامعة', 'ضيق الوقت', 'صعوبة الموضوع', 'التزامات شخصية']
                  : ['College exams', 'Lack of time', 'Topic difficulty', 'Personal commitments']
                ).map((reason) => {
                  const currentNote = notes[task.task_id] ?? task.note ?? '';
                  return (
                    <FilterChip
                      key={reason}
                      label={reason}
                      selected={currentNote === reason}
                      onPress={() =>
                        setNotes((previous) => ({
                          ...previous,
                          [task.task_id]: reason,
                        }))
                      }
                    />
                  );
                })}
              </View>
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
  const [expandedModules, setExpandedModules] = useState<string[]>(() => []);
  const params = useLocalSearchParams<{tab?: string; topic?: string; prompt?: string; panel?: string}>();
  const [tab, setTab] = useState<'curriculum'|'chat'|'studio'>(params.tab === 'chat' || params.tab === 'studio' ? params.tab : 'curriculum');
  const [panel, setPanel] = useState<'week'|'curriculum'|'activity'>(
    params.panel === 'week' || params.panel === 'activity' ? params.panel : 'curriculum',
  );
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
      <JourneyResources key={`${owner}:${id}`} owner={owner} journey={j} />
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
        {next && <PrimaryButton icon="book-outline" label={`${copy[next.action]}: ${next.topic.title}`} onPress={() => router.push(lessonRoute(id, next.topic.id, panel))} />}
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
        <View style={{ flexDirection: locale.rowDirection, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
            {t('study.currentWeek')}
          </AppText>
          <SecondaryButton
            compact
            icon="time-outline"
            label={t('study.editHoursAction')}
            onPress={() => setEditing(true)}
          />
        </View>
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
          <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
            {t('study.curriculum')}
          </AppText>
          {j.curriculum.modules.map((m, i) => {
            const isExpanded = expandedModules.includes(m.id);
            return (
              <View
                key={m.id}
                style={{
                  gap: 10,
                  padding: 14,
                  borderRadius: masariRadii.lg,
                  backgroundColor: theme.colors.surface,
                  borderWidth: 1,
                  borderColor: masariColors.border,
                  ...masariShadows.card,
                }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  onPress={() => {
                    setExpandedModules((items) =>
                      items.includes(m.id)
                        ? items.filter((item) => item !== m.id)
                        : [...items, m.id],
                    );
                  }}
                  style={{
                    flexDirection: locale.rowDirection,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <AppText variant="caption" weight="700" style={{ color: masariColors.primary, textAlign: locale.textAlignStart }}>
                      {t('study.moduleButton', {
                        number: i + 1,
                        title: m.title,
                        count: m.topics.length,
                      })}
                    </AppText>
                    <AppText variant="bodySmall" muted numberOfLines={isExpanded ? undefined : 2} style={{ textAlign: locale.textAlignStart }}>
                      {m.description}
                    </AppText>
                  </View>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={masariColors.textSecondary}
                  />
                </Pressable>
                {isExpanded ? (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    {m.topics.map((tp, topicIndex) => {
                      const weeks = [...j.history, ...(j.current_week ? [j.current_week] : [])];
                      const tpProg = topicTaskProgress(weeks, tp.id);
                      const isVisited = visit?.tid === tp.id && visit?.jid === id;
                      const lessonStatus: LessonCardStatus =
                        tpProg.total > 0 && tpProg.completed >= tpProg.total
                          ? 'completed'
                          : tpProg.completed > 0 || isVisited
                            ? 'in_progress'
                            : 'not_started';
                      const statusLabel =
                        lessonStatus === 'completed'
                          ? t('study.lessonCompleted')
                          : lessonStatus === 'in_progress'
                            ? t('study.lessonInProgress')
                            : t('study.lessonNotStarted');
                      return (
                        <LessonCard
                          key={tp.id}
                          lessonNumber={topicIndex + 1}
                          title={tp.title}
                          subtitle={tp.outcome}
                          durationLabel={t('study.minutes', { n: tp.estimated_minutes })}
                          status={lessonStatus}
                          statusLabel={statusLabel}
                          onPress={() => router.push(lessonRoute(id, tp.id, panel))}
                        />
                      );
                    })}
                    {m.assessment ? (
                      <View
                        style={{
                          padding: 12,
                          borderRadius: masariRadii.md,
                          backgroundColor: masariColors.surfaceSubtle,
                          gap: 4,
                        }}>
                        <AppText variant="caption" weight="700" style={{ color: masariColors.primary, textAlign: locale.textAlignStart }}>
                          {t('study.assessment')}
                        </AppText>
                        <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                          {m.assessment}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
          {j.curriculum.capstone_projects.length > 0 ? (
            <View
              style={{
                padding: 16,
                borderRadius: masariRadii.lg,
                backgroundColor: masariColors.surface,
                borderWidth: 1,
                borderColor: masariColors.border,
                gap: 6,
              }}>
              <AppText weight="700" style={{ textAlign: locale.textAlignStart }}>{t('study.capstones')}</AppText>
              {j.curriculum.capstone_projects.map((p, i) => (
                <AppText key={i} variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>• {p}</AppText>
              ))}
            </View>
          ) : null}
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
  const { id, goal, outline } = useLocalSearchParams<{ id?: string; goal?: string; outline?: string }>();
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
            key={`${session.uid}:${goal ?? ''}`}
            suggestedGoal={goal?.slice(0, 120)}
            suggestedInstructions={outline?.slice(0, 400)}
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
