import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  CourseCard,
  EmptyState,
  ErrorState,
  FeatureCard,
  LoadingSkeleton,
  PrimaryButton,
  ProgressBar,
  ProgressCard,
  SectionHeader,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { learningApi } from '@/services/learningApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

import { useLearningCopy } from './learningCopy';
import { taskProgress } from './learningProgress';
import { lessonRoute, overviewRoute, nextLesson, primaryJourney } from './lessonNavigation';
import { useLessonVisit } from './lessonVisit';

export function LearningTabExperience(): React.JSX.Element {
  const { session } = useAuth();
  const owner = session?.uid ?? '';
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const theme = useAppTheme();
  const recommendedCourses = useStudentWorkspaceStore((s) => s.recommendedCourses);

  const query = useQuery({
    queryKey: ['study-journeys', owner],
    queryFn: learningApi.list,
    enabled: !!owner,
  });
  const journeys = query.data?.journeys ?? [];
  const copy = useLearningCopy();
  const visit = useLessonVisit(owner).data;
  const activeJourneys = journeys.filter((j) => !j.course_progress?.is_complete);
  const completedJourneys = journeys.filter((j) => j.course_progress?.is_complete);
  const current = primaryJourney(activeJourneys, visit);
  const detail = useQuery({
    queryKey: ['study', owner, current?.journey_id],
    queryFn: () => learningApi.get(current!.journey_id),
    enabled: !!owner && !!current,
  });
  const next = detail.data && nextLesson(detail.data, visit);

  const currentProgressPct =
    current?.course_progress && current.course_progress.total_lessons > 0
      ? Math.round(
          (current.course_progress.completed_lessons /
            current.course_progress.total_lessons) *
            100,
        )
      : 0;

  const weeklyTaskStats = detail.data?.current_week
    ? taskProgress([detail.data.current_week])
    : null;
  const weeklyPct =
    weeklyTaskStats && weeklyTaskStats.total > 0
      ? Math.round((weeklyTaskStats.completed / weeklyTaskStats.total) * 100)
      : 0;

  const refreshableTopics = React.useMemo(() => {
    if (!detail.data) return [];
    const allWeeks = [
      ...detail.data.history,
      ...(detail.data.current_week ? [detail.data.current_week] : []),
    ];
    const completedTopicIds = new Set(
      allWeeks
        .flatMap((w) => w.tasks)
        .filter((task) => task.status === 'completed' && task.topic_id)
        .map((task) => task.topic_id!),
    );
    const materialTopicIds = new Set(
      detail.data.materials
        .filter((m) => ['notes', 'flashcards', 'quiz', 'mind_map'].includes(m.kind))
        .map((m) => m.topic),
    );
    const allTopics = detail.data.curriculum?.modules.flatMap((m) => m.topics) ?? [];
    return allTopics
      .filter((tp) => completedTopicIds.has(tp.id) || materialTopicIds.has(tp.id))
      .slice(0, 3);
  }, [detail.data]);

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          tintColor={theme.colors.accent}
          onRefresh={() => void query.refetch()}
        />
      }>
      {query.isPending ? (
        <LoadingSkeleton rows={3} />
      ) : query.isError ? (
        <ErrorState
          title={t('study.loadFailedTitle')}
          message={t('study.loadFailedBody')}
          retryLabel={t('study.retry')}
          onRetry={() => void query.refetch()}
        />
      ) : journeys.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon="school-outline"
            title={t('study.startTitle')}
            description={t('study.startBody')}
            actionLabel={t('study.createCourse')}
            onAction={() => router.push('/(app)/learning-journey')}
          />
          <View style={[styles.quickTilesRow, { flexDirection: locale.rowDirection }]}>
            <View style={styles.flexOne}>
              <FeatureCard
                icon="library-outline"
                title={copy.library}
                description={copy.libraryBody}
                tone="violet"
                onPress={() => router.push('/(app)/learning-library')}
              />
            </View>
            <View style={styles.flexOne}>
              <FeatureCard
                icon="ribbon-outline"
                title={t('study.passport')}
                description={t('study.currentSkills')}
                tone="primary"
                onPress={() => router.push('/(app)/skills-passport')}
              />
            </View>
          </View>
        </View>
      ) : (
        <>
          {current ? (
            <ProgressCard
              tone="sage"
              eyebrow={copy.continue}
              title={next?.topic.title ?? current.career_goal}
              subtitle={
                next
                  ? `${current.career_goal} · ${t('study.minutes', { n: next.topic.estimated_minutes })}`
                  : current.career_goal
              }
              progressPercent={currentProgressPct}
              progressLabel={
                current.course_progress
                  ? t('study.lessonCount', current.course_progress)
                  : undefined
              }
              badgeLabel={t(`study.${current.status}`)}
              badgeTone={current.status === 'active' ? 'primary' : 'neutral'}
              actionLabel={next ? copy[next.action] : copy.overview}
              actionIcon="play-circle-outline"
              onAction={() =>
                router.push(
                  next
                    ? lessonRoute(current.journey_id, next.topic.id)
                    : overviewRoute(current.journey_id),
                )
              }
            />
          ) : null}

          {detail.data?.current_week && weeklyTaskStats && weeklyTaskStats.total > 0 ? (
            <ProgressCard
              tone="surface"
              eyebrow={t('study.weeklyProgressTitle')}
              title={`${t('study.week', { n: detail.data.current_week.week_number })} · ${detail.data.current_week.theme}`}
              progressPercent={weeklyPct}
              progressLabel={t('study.progressSummary', {
                completed: weeklyTaskStats.completed,
                total: weeklyTaskStats.total,
              })}
              actionLabel={copy.overview}
              actionIcon="map-outline"
              onAction={() =>
                router.push({
                  pathname: '/(app)/learning-journey',
                  params: { id: detail.data!.journey_id, panel: 'week' },
                })
              }
            />
          ) : null}

          <View style={[styles.quickTilesRow, { flexDirection: locale.rowDirection }]}>
            <View style={styles.flexOne}>
              <FeatureCard
                icon="library-outline"
                title={copy.library}
                description={copy.libraryBody}
                tone="violet"
                onPress={() => router.push('/(app)/learning-library')}
              />
            </View>
            <View style={styles.flexOne}>
              <FeatureCard
                icon="ribbon-outline"
                title={t('study.passport')}
                description={t('study.currentSkills')}
                tone="primary"
                onPress={() => router.push('/(app)/skills-passport')}
              />
            </View>
          </View>

          <PrimaryButton
            icon="add-circle-outline"
            label={t('study.createCourse')}
            onPress={() => router.push('/(app)/learning-journey')}
          />

          {detail.data && refreshableTopics.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader
                title={t('study.refreshConceptTitle')}
                actionLabel={copy.library}
                onActionPress={() =>
                  router.push({
                    pathname: '/(app)/learning-library',
                    params: { jid: detail.data!.journey_id },
                  })
                }
              />
              <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                {t('study.refreshConceptBody')}
              </AppText>
              <View style={styles.listGap}>
                {refreshableTopics.map((tp) => (
                  <Pressable
                    key={tp.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('study.refreshConceptAction')}: ${tp.title}`}
                    onPress={() => router.push(lessonRoute(detail.data!.journey_id, tp.id))}
                    style={[styles.journeyCard, masariShadows.card]}>
                    <View style={[styles.journeyTop, { flexDirection: locale.rowDirection }]}>
                      <View style={styles.journeyIconWrap}>
                        <Ionicons name="refresh-outline" size={20} color={masariColors.primary} />
                      </View>
                      <View style={styles.flexOne}>
                        <AppText
                          variant="body"
                          weight="700"
                          style={{ textAlign: locale.textAlignStart }}>
                          {tp.title}
                        </AppText>
                        <AppText
                          variant="caption"
                          muted
                          numberOfLines={1}
                          style={{ textAlign: locale.textAlignStart }}>
                          {tp.outcome}
                        </AppText>
                      </View>
                      <StatusBadge tone="violet" label={t('study.refreshConceptAction')} />
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {activeJourneys.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t('study.activeJourneys')} />
              <View style={styles.listGap}>
                {activeJourneys.map((journey) => {
                  const prog = journey.course_progress;
                  const pct =
                    prog && prog.total_lessons > 0
                      ? Math.round((prog.completed_lessons / prog.total_lessons) * 100)
                      : 0;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={[
                        `${t('study.openJourney')}: ${journey.career_goal}`,
                        prog && t('study.lessonCount', prog),
                      ]
                        .filter(Boolean)
                        .join('. ')}
                      key={journey.journey_id}
                      onPress={() =>
                        router.push({
                          pathname: '/(app)/learning-journey',
                          params: { id: journey.journey_id },
                        })
                      }
                      style={[styles.journeyCard, masariShadows.card]}>
                      <View
                        style={[
                          styles.journeyTop,
                          { flexDirection: locale.rowDirection },
                        ]}>
                        <View style={styles.journeyIconWrap}>
                          <Ionicons
                            name="book-outline"
                            size={20}
                            color={masariColors.primary}
                          />
                        </View>
                        <View style={styles.flexOne}>
                          <AppText
                            variant="subtitle"
                            weight="700"
                            style={{ textAlign: locale.textAlignStart }}>
                            {journey.career_goal}
                          </AppText>
                          {prog ? (
                            <AppText
                              variant="caption"
                              muted
                              style={{ textAlign: locale.textAlignStart }}>
                              {t('study.lessonCount', prog)}
                            </AppText>
                          ) : null}
                        </View>
                        <StatusBadge
                          label={t(`study.${journey.status}`)}
                          tone={journey.status === 'active' ? 'primary' : 'neutral'}
                        />
                      </View>
                      {prog ? (
                        <ProgressBar
                          value={pct}
                          height={6}
                          accessibilityLabel={journey.career_goal}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {completedJourneys.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t('study.completedJourneys')} />
              <View style={styles.listGap}>
                {completedJourneys.map((journey) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('study.openJourney')}: ${journey.career_goal}`}
                    key={journey.journey_id}
                    onPress={() =>
                      router.push({
                        pathname: '/(app)/learning-journey',
                        params: { id: journey.journey_id },
                      })
                    }
                    style={[styles.journeyCard, masariShadows.card]}>
                    <View
                      style={[
                        styles.journeyTop,
                        { flexDirection: locale.rowDirection },
                      ]}>
                      <View style={[styles.journeyIconWrap, styles.doneIconWrap]}>
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={masariColors.success}
                        />
                      </View>
                      <View style={styles.flexOne}>
                        <AppText
                          variant="subtitle"
                          weight="700"
                          style={{ textAlign: locale.textAlignStart }}>
                          {journey.career_goal}
                        </AppText>
                        {journey.course_progress ? (
                          <AppText
                            variant="caption"
                            muted
                            style={{ textAlign: locale.textAlignStart }}>
                            {t('study.lessonCount', journey.course_progress)}
                          </AppText>
                        ) : null}
                      </View>
                      <StatusBadge label={t('study.courseComplete')} tone="success" />
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {recommendedCourses.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t('study.recommendedCoursesTitle')} />
              <View style={styles.listGap}>
                {recommendedCourses.slice(0, 4).map((course) => (
                  <CourseCard
                    key={course.id}
                    title={course.title}
                    category={course.category}
                    provider={course.provider}
                    description={course.description}
                    reason={
                      locale.language === 'ar'
                        ? course.reason_ar
                        : course.reason_en
                    }
                    statusLabel={t('home.verifiedLabel')}
                    actionLabel={t('home.openCourseAction')}
                    onPress={() => {
                      if (course.url && course.url.startsWith('https://')) {
                        void Linking.openURL(course.url);
                      } else {
                        router.push('/(app)/learning-journey');
                      }
                    }}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
    gap: 18,
    maxWidth: 700,
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
  },
  emptyWrap: {
    gap: 16,
    paddingVertical: 12,
  },
  quickTilesRow: {
    gap: 10,
    alignItems: 'stretch',
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  section: {
    gap: 10,
  },
  listGap: {
    gap: 10,
  },
  journeyCard: {
    padding: 16,
    borderRadius: masariRadii.lg,
    backgroundColor: masariColors.surface,
    borderWidth: 1,
    borderColor: masariColors.border,
    gap: 12,
  },
  journeyTop: {
    alignItems: 'center',
    gap: 12,
  },
  journeyIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: masariColors.softSage,
    flexShrink: 0,
  },
  doneIconWrap: {
    backgroundColor: masariColors.successBg,
  },
});
