import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SectionHeader,
  SkillCard,
  StatCard,
  StatusBadge,
} from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { learningApi } from '@/services/learningApi';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import { passportSections } from './passportModel';

export function SkillsPassport({
  owner,
  onBack,
  journeyId,
}: {
  owner: string;
  onBack: () => void;
  journeyId?: string;
}): React.JSX.Element {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const current = useQuery({
    queryKey: ['skills-passport', owner],
    queryFn: learningApi.passport,
    staleTime: 0,
  });
  const [selected, select] = React.useState(journeyId ?? '');
  const journeys = useQuery({
    queryKey: ['study-journeys', owner],
    queryFn: learningApi.list,
  });
  const effectiveSelected = selected || journeys.data?.journeys[0]?.journey_id || '';

  const comparison = useQuery({
    queryKey: ['passport-targets', owner, effectiveSelected],
    queryFn: () => learningApi.comparison(effectiveSelected || undefined),
  });
  const goal = useQuery({
    queryKey: ['study', owner, effectiveSelected],
    queryFn: () => learningApi.get(effectiveSelected),
    enabled: !!effectiveSelected,
  });
  const analysis = useMutation({
    mutationFn: () =>
      learningApi.analyzePassport(
        t('study.passportAnalysisQuestion'),
        effectiveSelected || undefined,
      ),
  });
  const { current: skills, targets } = passportSections(
    current.data?.skills ?? [],
    comparison.data,
  );
  const courseEarned = current.data?.course_earned_skills ?? [];

  return (
    <View style={styles.root}>
      <View style={{ alignItems: 'flex-start' }}>
        <SecondaryButton
          compact
          icon={locale.isRTL ? 'arrow-forward' : 'arrow-back'}
          label={t(journeyId ? 'study.backToJourney' : 'study.back')}
          onPress={onBack}
        />
      </View>

      <View style={[styles.heroCard, masariShadows.card]}>
        <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
          <View style={styles.heroIconWrap}>
            <Ionicons name="ribbon" size={22} color={masariColors.primary} />
          </View>
          <View style={styles.flexOne}>
            <AppText
              variant="title"
              weight="700"
              accessibilityRole="header"
              style={{ textAlign: locale.textAlignStart }}>
              {t('study.passport')}
            </AppText>
          </View>
        </View>

        <View style={[styles.statsRow, { flexDirection: locale.rowDirection }]}>
          <StatCard
            icon="checkmark-circle-outline"
            tone="primary"
            value={String(skills.length)}
            label={t('study.currentSkills')}
          />
          <StatCard
            icon="school-outline"
            tone="violet"
            value={String(courseEarned.length)}
            label={t('study.courseEarnedSkills')}
          />
        </View>

        <PrimaryButton
          icon="sparkles-outline"
          label={t('study.analyzePassport')}
          loading={analysis.isPending}
          onPress={() => analysis.mutate()}
        />
      </View>

      {analysis.data ? (
        <View style={[styles.insightsCard, masariShadows.card]}>
          <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
            <AppText
              variant="subtitle"
              weight="700"
              style={{ color: masariColors.violet, textAlign: locale.textAlignStart }}>
              {t('study.agentInsights')}
            </AppText>
            <StatusBadge tone="violet" icon="sparkles-outline" label="AI" />
          </View>
          <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
            {analysis.data.agent_summary}
          </AppText>
          <View style={styles.listGap}>
            {analysis.data.skill_notes.map((skill) => {
              const verifiedCount = skill.evidence_statuses.filter(
                (status) => status === 'verified',
              ).length;
              return (
                <SkillCard
                  key={skill.skill_id}
                  name={skill.skill}
                  tone={verifiedCount > 0 ? 'success' : 'violet'}
                  statusLabel={skill.proficiency_level || undefined}
                  evidenceLabel={t('study.evidence', {
                    count: skill.evidence_count,
                    verified: verifiedCount,
                  })}
                />
              );
            })}
          </View>
        </View>
      ) : null}

      {analysis.isError ? (
        <ErrorState
          title={t('study.agentInsights')}
          message={t('study.analysisFailed')}
          retryLabel={t('study.retry')}
          onRetry={() => analysis.mutate()}
        />
      ) : null}

      <View style={styles.section}>
        <SectionHeader title={t('study.currentSkills')} />
        {current.isPending ? (
          <LoadingSkeleton rows={2} />
        ) : current.isError ? (
          <ErrorState
            title={t('study.currentSkills')}
            message={t('study.loadFailedBody')}
            retryLabel={t('study.retry')}
            onRetry={() => void current.refetch()}
          />
        ) : skills.length ? (
          <View style={styles.listGap}>
            {skills.map((s) => {
              const verifiedCount = s.evidence.filter(
                (e) => e.verification_status === 'verified',
              ).length;
              return (
                <SkillCard
                  key={s.skill_id}
                  icon="ribbon-outline"
                  name={s.canonical_name}
                  tone={verifiedCount > 0 ? 'success' : 'primary'}
                  statusLabel={s.proficiency_level || undefined}
                  evidenceLabel={t('study.evidence', {
                    count: s.evidence.length,
                    verified: verifiedCount,
                  })}
                />
              );
            })}
          </View>
        ) : (
          <EmptyState
            icon="ribbon-outline"
            title={t('study.currentSkills')}
            description={t('study.noSkills')}
          />
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('study.courseEarnedSkills')} />
        <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
          {t('study.courseEarnedNotice')}
        </AppText>
        {current.data ? (
          courseEarned.length ? (
            <View style={styles.listGap}>
              {courseEarned.map((skill) => (
                <SkillCard
                  key={`${skill.journey_id}:${skill.week_number}:${skill.topic_id}`}
                  icon="school-outline"
                  tone="violet"
                  name={skill.skill_name}
                  statusLabel={t('study.week', { n: skill.week_number })}
                  evidenceLabel={t('study.courseEarnedSource', {
                    course: skill.career_goal,
                    week: skill.week_number,
                  })}
                />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="school-outline"
              title={t('study.courseEarnedSkills')}
              description={t('study.noCourseEarnedSkills')}
            />
          )
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('study.futureSkills')} />
        {comparison.data?.career_title ? (
          <AppText weight="600" style={{ textAlign: locale.textAlignStart }}>
            {comparison.data.career_title}
          </AppText>
        ) : null}
        <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
          {t('study.gapNotice')}
        </AppText>
        {comparison.isPending ? (
          <LoadingSkeleton rows={2} />
        ) : comparison.isError ? (
          <ErrorState
            title={t('study.futureSkills')}
            message={t('study.loadFailedBody')}
            retryLabel={t('study.retry')}
            onRetry={() => void comparison.refetch()}
          />
        ) : targets.length ? (
          <View style={[styles.chipsWrap, { flexDirection: locale.rowDirection }]}>
            {targets.map((s) => (
              <StatusBadge
                key={s.catalogue_skill}
                tone="neutral"
                icon="ellipse-outline"
                label={s.catalogue_skill}
              />
            ))}
          </View>
        ) : (
          <AppText muted style={{ textAlign: locale.textAlignStart }}>
            {t('study.noTargets')}
          </AppText>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('study.journeyTargets')} />
        <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
          {t('study.targetsNotice')}
        </AppText>
        {journeys.isError ? (
          <SecondaryButton
            label={t('study.retry')}
            onPress={() => void journeys.refetch()}
          />
        ) : journeys.isPending ? (
          <LoadingSkeleton rows={1} />
        ) : journeys.data?.journeys.length ? (
          <View style={[styles.chipsWrap, { flexDirection: locale.rowDirection }]}>
            {journeys.data.journeys.map((j) => (
              <FilterChip
                key={j.journey_id}
                label={j.career_goal}
                selected={j.journey_id === effectiveSelected}
                onPress={() => select(j.journey_id)}
              />
            ))}
          </View>
        ) : (
          <AppText muted style={{ textAlign: locale.textAlignStart }}>
            {t('study.none')}
          </AppText>
        )}

        {effectiveSelected && goal.isPending ? <LoadingSkeleton rows={1} /> : null}
        {effectiveSelected && goal.isError ? (
          <SecondaryButton
            label={t('study.retry')}
            onPress={() => void goal.refetch()}
          />
        ) : null}
        {goal.data ? (
          <View style={[styles.goalCard, masariShadows.card]}>
            <AppText weight="700" style={{ textAlign: locale.textAlignStart }}>
              {goal.data.career_goal}
            </AppText>
            <View style={[styles.chipsWrap, { flexDirection: locale.rowDirection }]}>
              {[
                ...new Set([
                  ...goal.data.preferences.focus_areas,
                  ...(goal.data.curriculum?.modules.map((m) => m.title) ?? []),
                ]),
              ].map((v) => (
                <StatusBadge key={v} tone="primary" label={v} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 18,
    paddingBottom: 24,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  rowBetween: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 14,
  },
  heroIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statsRow: {
    gap: 10,
  },
  insightsCard: {
    backgroundColor: masariColors.softLavender,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: '#DDD3F7',
    padding: 16,
    gap: 10,
  },
  section: {
    gap: 10,
  },
  listGap: {
    gap: 10,
  },
  chipsWrap: {
    flexWrap: 'wrap',
    gap: 8,
  },
  goalCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 14,
    gap: 10,
  },
});
