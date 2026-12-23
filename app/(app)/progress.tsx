import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppHeader,
  AppText,
  EmptyState,
  LoadingSkeleton,
  ProgressCard,
  ScreenContainer,
  SectionHeader,
  StatCard,
} from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useAppLocale } from '@/hooks/useAppLocale';
import { learningApi } from '@/services/learningApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';

export default function MyProgressScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const { session } = useAuth();
  const owner = session?.uid ?? '';

  const savedOpportunities = useStudentWorkspaceStore((s) => s.savedOpportunities);
  const applications = useStudentWorkspaceStore((s) => s.applications);

  const journeysQuery = useQuery({
    queryKey: ['study-journeys', owner],
    queryFn: learningApi.list,
    enabled: !!owner,
  });
  const passportQuery = useQuery({
    queryKey: ['skills-passport', owner],
    queryFn: learningApi.passport,
    enabled: !!owner,
  });

  const journeys = journeysQuery.data?.journeys ?? [];
  const completedLessons = journeys.reduce(
    (acc, j) => acc + (j.course_progress?.completed_lessons ?? 0),
    0,
  );
  const skillsCount = passportQuery.data?.skills.length ?? 0;
  const courseSkillsCount = passportQuery.data?.course_earned_skills.length ?? 0;

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('mustaqbali.progress.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(app)'))}
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
          {t('mustaqbali.progress.subtitle')}
        </AppText>

        {journeysQuery.isPending || passportQuery.isPending ? (
          <LoadingSkeleton rows={3} />
        ) : (
          <>
            <View style={[styles.statsRow, { flexDirection: locale.rowDirection }]}>
              <StatCard
                icon="checkmark-circle-outline"
                tone="primary"
                value={String(completedLessons)}
                label={t('mustaqbali.progress.lessonsDone')}
              />
              <StatCard
                icon="book-outline"
                tone="violet"
                value={String(journeys.length)}
                label={t('mustaqbali.progress.journeysActive')}
              />
            </View>

            <View style={[styles.statsRow, { flexDirection: locale.rowDirection }]}>
              <StatCard
                icon="ribbon-outline"
                tone="primary"
                value={String(skillsCount)}
                label={t('mustaqbali.progress.skillsRecorded')}
              />
              <StatCard
                icon="school-outline"
                tone="success"
                value={String(courseSkillsCount)}
                label={t('mustaqbali.progress.courseSkills')}
              />
            </View>

            <View style={[styles.statsRow, { flexDirection: locale.rowDirection }]}>
              <StatCard
                icon="bookmark-outline"
                tone="violet"
                value={String(savedOpportunities.length)}
                label={t('mustaqbali.progress.savedJobs')}
              />
              <StatCard
                icon="briefcase-outline"
                tone="neutral"
                value={String(applications.length)}
                label={t('mustaqbali.progress.applicationsCount')}
              />
            </View>

            <View style={styles.section}>
              <SectionHeader title={t('mustaqbali.progress.journeyBreakdown')} />
              {journeys.length === 0 ? (
                <EmptyState
                  icon="bar-chart-outline"
                  title={t('mustaqbali.progress.title')}
                  description={t('mustaqbali.progress.noData')}
                  actionLabel={t('study.createCourse')}
                  onAction={() => router.push('/(app)/learning-journey')}
                />
              ) : (
                journeys.map((j) => {
                  const prog = j.course_progress;
                  const pct =
                    prog && prog.total_lessons > 0
                      ? Math.round((prog.completed_lessons / prog.total_lessons) * 100)
                      : 0;
                  return (
                    <ProgressCard
                      key={j.journey_id}
                      title={j.career_goal}
                      progressPercent={pct}
                      progressLabel={prog ? t('study.lessonCount', prog) : undefined}
                      badgeLabel={prog?.is_complete ? t('study.courseComplete') : t(`study.${j.status}`)}
                      badgeTone={prog?.is_complete ? 'success' : 'primary'}
                      actionLabel={t('study.openJourney')}
                      onAction={() =>
                        router.push({
                          pathname: '/(app)/learning-journey',
                          params: { id: j.journey_id },
                        })
                      }
                    />
                  );
                })
              )}
            </View>
          </>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingVertical: 0, maxWidth: '100%' },
  body: { padding: 20, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  statsRow: { gap: 10 },
  section: { gap: 10, marginTop: 4 },
});
