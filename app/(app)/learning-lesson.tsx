import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  ProgressBar,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { StudyTopic } from '@/features/learning/StudyTopic';
import { useLearningCopy } from '@/features/learning/learningCopy';
import { topicTaskProgress } from '@/features/learning/learningProgress';
import { learningHome, lessonRoute, overviewRoute } from '@/features/learning/lessonNavigation';
import { useRememberLesson } from '@/features/learning/lessonVisit';
import { learningApi } from '@/services/learningApi';
import { awardEligibleActivityEnergy } from '@/features/home/CareerActivityScreen';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export default function LessonScreen(): React.JSX.Element {
  const { jid, tid, section, tool, fromPanel } = useLocalSearchParams<{
    jid?: string;
    tid?: string;
    section?: string;
    tool?: string;
    fromPanel?: string;
  }>();
  const owner = useAuth().session?.uid ?? '';
  const { t } = useTranslation();
  const locale = useAppLocale();
  const copy = useLearningCopy();
  const router = useRouter();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['study', owner, jid],
    queryFn: () => learningApi.get(jid!),
    enabled: !!(owner && jid && tid),
  });

  const modules = query.data?.curriculum?.modules ?? [];
  const allTopics = modules.flatMap((m) => m.topics);
  const currentModule = modules.find((m) => m.topics.some((tp) => tp.id === tid));
  const topicIndex = allTopics.findIndex((tp) => tp.id === tid);
  const topic = topicIndex >= 0 ? allTopics[topicIndex] : undefined;
  const prevTopic = topicIndex > 0 ? allTopics[topicIndex - 1] : undefined;
  const nextTopic =
    topicIndex >= 0 && topicIndex < allTopics.length - 1
      ? allTopics[topicIndex + 1]
      : undefined;

  useRememberLesson(owner, jid, topic?.id);

  const taskProg =
    query.data && topic
      ? topicTaskProgress(
          [...query.data.history, ...(query.data.current_week ? [query.data.current_week] : [])],
          topic.id,
        )
      : { completed: 0, total: 0 };
  const isCompleted = taskProg.total > 0 && taskProg.completed >= taskProg.total;
  const progressPct =
    taskProg.total > 0 ? Math.round((taskProg.completed / taskProg.total) * 100) : 0;

  useEffect(() => {
    if (owner && jid && topic?.id && isCompleted) {
      void awardEligibleActivityEnergy(owner, qc, {
        activityId: `lesson:${jid}:${topic.id}`,
        kind: 'lesson',
        titleEn: `Lesson completed: ${topic.title}`,
        titleAr: `إتمام درس: ${topic.title}`,
      });
    }
  }, [isCompleted, jid, owner, qc, topic?.id, topic?.title]);

  return (
    <ScreenContainer
      scrollable
      contentStyle={{ gap: 16, maxWidth: 700, width: '100%', alignSelf: 'center', paddingBottom: 28 }}>
      <View
        style={{
          flexDirection: locale.rowDirection,
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}>
        <SecondaryButton
          compact
          icon={locale.isRTL ? 'arrow-forward' : 'arrow-back'}
          label={jid ? t('study.backToWeeklyPlan') : copy.back}
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace(jid ? overviewRoute(jid, fromPanel) : learningHome)
          }
        />
        {jid ? (
          <SecondaryButton
            compact
            icon="map-outline"
            label={copy.overview}
            onPress={() => router.navigate(overviewRoute(jid, fromPanel))}
          />
        ) : null}
      </View>

      {query.data && topic ? (
        <>
          <View
            style={[
              {
                padding: 18,
                borderRadius: masariRadii.lg,
                backgroundColor: masariColors.surface,
                borderWidth: 1,
                borderColor: masariColors.border,
                gap: 10,
              },
              masariShadows.card,
            ]}>
            <View
              style={{
                flexDirection: locale.rowDirection,
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}>
              <AppText
                variant="caption"
                weight="700"
                style={{ color: masariColors.primary, flex: 1, textAlign: locale.textAlignStart }}>
                {query.data.career_goal}
                {currentModule ? ` · ${currentModule.title}` : ''}
              </AppText>
              <StatusBadge
                tone={isCompleted ? 'success' : taskProg.completed > 0 ? 'primary' : 'neutral'}
                icon={isCompleted ? 'checkmark-circle' : 'book-outline'}
                label={
                  isCompleted
                    ? t('study.lessonCompleted')
                    : taskProg.completed > 0
                      ? t('study.lessonInProgress')
                      : t('study.lessonOf', { current: topicIndex + 1, total: allTopics.length })
                }
              />
            </View>

            <AppText
              variant="heading"
              accessibilityRole="header"
              style={{ textAlign: locale.textAlignStart }}>
              {topic.title}
            </AppText>

            <View style={{ flexDirection: locale.rowDirection, flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <StatusBadge
                tone="violet"
                label={t('study.lessonOf', { current: topicIndex + 1, total: allTopics.length })}
              />
              <StatusBadge tone="neutral" label={t(`study.${topic.difficulty}`)} />
              <View style={{ flexDirection: locale.rowDirection, alignItems: 'center', gap: 4 }}>
                <Ionicons name="time-outline" size={14} color={masariColors.textSecondary} />
                <AppText variant="caption" muted>
                  {t('study.estimatedMinutes', { n: topic.estimated_minutes })}
                </AppText>
              </View>
            </View>

            {taskProg.total > 0 ? (
              <View style={{ gap: 5, marginTop: 2 }}>
                <ProgressBar
                  value={progressPct}
                  height={6}
                  tone={isCompleted ? 'success' : 'primary'}
                  accessibilityLabel={topic.title}
                />
                <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                  {t('study.topicProgressSummary', taskProg)}
                </AppText>
              </View>
            ) : null}
          </View>

          <StudyTopic
            key={`${owner}:${jid}:${tid}`}
            owner={owner}
            journey={query.data}
            topic={topic}
            initialSection={section}
            initialTool={tool}
            onAskLesson={() =>
              router.push({
                pathname: '/(app)/learning-journey',
                params: { id: jid!, tab: 'chat', topic: topic.id },
              })
            }
            onOpenStudio={() =>
              router.push({
                pathname: '/(app)/learning-journey',
                params: { id: jid!, tab: 'studio', topic: topic.id },
              })
            }
          />

          <View
            style={{
              flexDirection: locale.rowDirection,
              gap: 10,
              marginTop: 4,
            }}>
            {prevTopic && jid ? (
              <View style={{ flex: 1 }}>
                <SecondaryButton
                  compact
                  icon={locale.isRTL ? 'arrow-forward' : 'arrow-back'}
                  label={t('study.previousLesson')}
                  onPress={() => router.replace(lessonRoute(jid, prevTopic.id))}
                />
              </View>
            ) : null}
            {nextTopic && jid ? (
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  compact
                  icon={locale.isRTL ? 'arrow-back' : 'arrow-forward'}
                  label={t('study.nextLesson')}
                  onPress={() => router.replace(lessonRoute(jid, nextTopic.id))}
                />
              </View>
            ) : null}
          </View>
        </>
      ) : query.isError ? (
        <ErrorState
          title={t('study.loadFailedTitle')}
          message={t('study.loadFailedBody')}
          retryLabel={t('study.retry')}
          onRetry={() => void query.refetch()}
        />
      ) : jid && tid && query.isPending ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <ErrorState
          title={copy.unavailable}
          message={t('study.loadFailedBody')}
          retryLabel={copy.back}
          onRetry={() => router.replace(jid ? overviewRoute(jid) : learningHome)}
        />
      )}
    </ScreenContainer>
  );
}
