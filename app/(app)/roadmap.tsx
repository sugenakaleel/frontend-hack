import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  FeatureCard,
  LoadingSkeleton,
  PrimaryButton,
  ProgressBar,
  ScreenContainer,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useAppLocale } from '@/hooks/useAppLocale';
import { learningApi } from '@/services/learningApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export default function MyRoadmapScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const { session } = useAuth();
  const owner = session?.uid ?? '';
  const profile = useStudentWorkspaceStore((s) => s.profile);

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
  const firstJourneyId = journeysQuery.data?.journeys[0]?.journey_id;
  const comparisonQuery = useQuery({
    queryKey: ['passport-targets', owner, firstJourneyId ?? ''],
    queryFn: () => learningApi.comparison(firstJourneyId),
    enabled: !!owner,
  });

  const journeys = journeysQuery.data?.journeys ?? [];
  const skills = passportQuery.data?.skills ?? [];
  const targets = comparisonQuery.data?.skills ?? [];
  const careerGoal =
    profile?.preferred_roles?.[0] || profile?.career_interests?.[0] || '';

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('mustaqbali.roadmap.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(app)'))}
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
          {t('mustaqbali.roadmap.subtitle')}
        </AppText>

        {/* Career Goal Hero */}
        <View style={styles.heroCard}>
          <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
            <StatusBadge tone="primary" icon="map-outline" label={t('mustaqbali.roadmap.goalLabel')} />
            {profile?.education_level ? (
              <StatusBadge tone="violet" label={t(`onboarding.edu_${profile.education_level}`)} />
            ) : null}
          </View>
          <AppText
            variant="title"
            weight="700"
            style={[styles.heroTitle, { textAlign: locale.textAlignStart }]}>
            {careerGoal || t('mustaqbali.roadmap.goalEmpty')}
          </AppText>
          {!careerGoal ? (
            <SecondaryButton
              compact
              icon="create-outline"
              label={t('profileView.editProfileButton')}
              onPress={() => router.replace({ pathname: '/(app)', params: { tab: 'profile' } })}
            />
          ) : null}
        </View>

        {/* Skills & Gaps */}
        <View style={styles.section}>
          <SectionHeader
            title={t('mustaqbali.roadmap.skillsTitle')}
            actionLabel={t('mustaqbali.roadmap.openPassport')}
            onActionPress={() => router.push('/(app)/skills-passport')}
          />
          <View style={[styles.card, masariShadows.card]}>
            <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
              <AppText variant="body" weight="700">
                {t('mustaqbali.roadmap.currentSkillsCount', { count: skills.length })}
              </AppText>
              <Ionicons name="ribbon-outline" size={20} color={masariColors.primary} />
            </View>
            {targets.length > 0 ? (
              <View style={styles.gap8}>
                <AppText variant="caption" weight="600" muted style={{ textAlign: locale.textAlignStart }}>
                  {t('mustaqbali.roadmap.missingTargets')}
                </AppText>
                <View style={[styles.chipsWrap, { flexDirection: locale.rowDirection }]}>
                  {targets.slice(0, 8).map((item) => (
                    <StatusBadge
                      key={item.catalogue_skill}
                      tone="violet"
                      label={item.catalogue_skill}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </View>

        {/* Learning Milestones */}
        <View style={styles.section}>
          <SectionHeader
            title={t('mustaqbali.roadmap.milestonesTitle')}
            actionLabel={t('mustaqbali.roadmap.openLearning')}
            onActionPress={() => router.replace({ pathname: '/(app)', params: { tab: 'learning' } })}
          />
          {journeysQuery.isPending ? (
            <LoadingSkeleton rows={2} />
          ) : journeysQuery.isError ? (
            <ErrorState
              title={t('study.loadFailedTitle')}
              message={t('study.loadFailedBody')}
              retryLabel={t('study.retry')}
              onRetry={() => void journeysQuery.refetch()}
            />
          ) : journeys.length === 0 ? (
            <EmptyState
              icon="school-outline"
              title={t('mustaqbali.roadmap.milestonesTitle')}
              description={t('mustaqbali.roadmap.noJourneys')}
              actionLabel={t('study.createCourse')}
              onAction={() => router.push('/(app)/learning-journey')}
            />
          ) : (
            <View style={styles.timelineList}>
              {journeys.map((j, index) => {
                const prog = j.course_progress;
                const pct =
                  prog && prog.total_lessons > 0
                    ? Math.round((prog.completed_lessons / prog.total_lessons) * 100)
                    : 0;
                const isDone = prog?.is_complete;
                return (
                  <View key={j.journey_id} style={[styles.milestoneCard, masariShadows.card]}>
                    <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
                      <View style={[styles.milestoneLeft, { flexDirection: locale.rowDirection }]}>
                        <View
                          style={[
                            styles.stepDot,
                            isDone ? styles.stepDotDone : null,
                          ]}>
                          <AppText variant="caption" weight="700" style={{ color: masariColors.white }}>
                            {String(index + 1)}
                          </AppText>
                        </View>
                        <AppText
                          variant="subtitle"
                          weight="700"
                          style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
                          {j.career_goal}
                        </AppText>
                      </View>
                      <StatusBadge
                        tone={isDone ? 'success' : 'primary'}
                        label={isDone ? t('study.courseComplete') : t(`study.${j.status}`)}
                      />
                    </View>
                    {prog ? (
                      <View style={styles.gap6}>
                        <ProgressBar
                          value={pct}
                          height={6}
                          tone={isDone ? 'success' : 'primary'}
                          accessibilityLabel={j.career_goal}
                        />
                        <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                          {t('study.lessonCount', prog)}
                        </AppText>
                      </View>
                    ) : null}
                    <PrimaryButton
                      compact
                      icon="arrow-forward-outline"
                      label={t('study.openJourney')}
                      onPress={() =>
                        router.push({
                          pathname: '/(app)/learning-journey',
                          params: { id: j.journey_id },
                        })
                      }
                    />
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Career Readiness Activities */}
        <View style={styles.section}>
          <SectionHeader title={t('mustaqbali.roadmap.readinessTitle')} />
          <View style={[styles.gridRow, { flexDirection: locale.rowDirection }]}>
            <View style={styles.flexOne}>
              <FeatureCard
                icon="mic-outline"
                tone="violet"
                title={t('mustaqbali.roadmap.practiceInterview')}
                description={t('home.interviewDesc')}
                onPress={() => router.push('/(app)/interviews')}
              />
            </View>
            <View style={styles.flexOne}>
              <FeatureCard
                icon="sparkles-outline"
                tone="primary"
                title={t('mustaqbali.dashboard.askCoach')}
                description={t('home.guidanceDesc')}
                onPress={() => router.push({ pathname: '/(app)/guidance', params: { mode: 'text' } })}
              />
            </View>
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0,
    paddingVertical: 0,
    maxWidth: '100%',
  },
  body: {
    padding: 20,
    gap: 20,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  heroCard: {
    backgroundColor: masariColors.softSage,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 18,
    gap: 10,
  },
  heroTitle: {
    color: masariColors.textPrimary,
  },
  section: {
    gap: 10,
  },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 10,
  },
  rowBetween: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chipsWrap: {
    flexWrap: 'wrap',
    gap: 6,
  },
  gap8: {
    gap: 8,
  },
  gap6: {
    gap: 6,
  },
  timelineList: {
    gap: 12,
  },
  milestoneCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 12,
  },
  milestoneLeft: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: masariColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: {
    backgroundColor: masariColors.success,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  gridRow: {
    gap: 10,
  },
});
