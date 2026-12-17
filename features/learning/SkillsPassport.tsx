import React from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText, SecondaryButton } from '@/components/ui';
import { learningApi } from '@/services/learningApi';
import { passportSections } from './passportModel';

export function SkillsPassport({
  owner,
  onBack,
  journeyId,
}: {
  owner: string;
  onBack: () => void;
  journeyId?: string;
}) {
  const { t } = useTranslation();
  const current = useQuery({
    queryKey: ['skills-passport', owner],
    queryFn: learningApi.passport,
    staleTime: 0,
  });
  const [selected, select] = React.useState(journeyId ?? '');
  const comparison = useQuery({
    queryKey: ['passport-targets', owner, selected],
    queryFn: () => learningApi.comparison(selected || undefined),
  });
  const journeys = useQuery({
    queryKey: ['study-journeys', owner],
    queryFn: learningApi.list,
  });
  React.useEffect(() => {
    if (!selected && journeys.data?.journeys[0]) {
      select(journeys.data.journeys[0].journey_id);
    }
  }, [selected, journeys.data]);
  const goal = useQuery({
    queryKey: ['study', owner, selected],
    queryFn: () => learningApi.get(selected),
    enabled: !!selected,
  });
  const analysis = useMutation({
    mutationFn: () =>
      learningApi.analyzePassport(
        t('study.passportAnalysisQuestion'),
        selected || undefined,
      ),
  });
  const { current: skills, targets } = passportSections(
    current.data?.skills ?? [],
    comparison.data,
  );
  return (
    <View style={{ gap: 16 }}>
      <SecondaryButton label={t(journeyId ? 'study.backToJourney' : 'study.back')} onPress={onBack} compact />
      <AppText variant="title">{t('study.passport')}</AppText>
      <SecondaryButton
        icon="sparkles-outline"
        label={t('study.analyzePassport')}
        loading={analysis.isPending}
        onPress={() => analysis.mutate()}
      />
      {analysis.data ? (
        <View style={{ gap: 8 }}>
          <AppText variant="subtitle">{t('study.agentInsights')}</AppText>
          <AppText>{analysis.data.agent_summary}</AppText>
          {analysis.data.skill_notes.map((skill) => (
            <View key={skill.skill_id}>
              <AppText weight="600">{skill.skill}</AppText>
              <AppText variant="caption">
                {t('study.evidence', {
                  count: skill.evidence_count,
                  verified: skill.evidence_statuses.filter(
                    (status) => status === 'verified',
                  ).length,
                })}
                {skill.proficiency_level ? ` · ${skill.proficiency_level}` : ''}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      {analysis.isError ? (
        <AppText accessibilityRole="alert">{t('study.analysisFailed')}</AppText>
      ) : null}
      <AppText variant="subtitle">{t('study.currentSkills')}</AppText>
      {current.isPending ? (
        <AppText>{t('study.loading')}</AppText>
      ) : current.isError ? (
        <SecondaryButton
          label={t('study.retry')}
          onPress={() => void current.refetch()}
        />
      ) : skills.length ? (
        skills.map((s) => (
          <View key={s.skill_id}>
            <AppText weight="600">{s.canonical_name}</AppText>
            <AppText variant="caption">
              {t('study.evidence', {
                count: s.evidence.length,
                verified: s.evidence.filter(
                  (e) => e.verification_status === 'verified',
                ).length,
              })}
              {s.proficiency_level ? ` · ${s.proficiency_level}` : ''}
            </AppText>
          </View>
        ))
      ) : (
        <AppText>{t('study.noSkills')}</AppText>
      )}
      <AppText variant="subtitle">{t('study.courseEarnedSkills')}</AppText>
      <AppText variant="caption">{t('study.courseEarnedNotice')}</AppText>
      {current.data && (current.data.course_earned_skills?.length ? (
        current.data.course_earned_skills.map((skill) => (
          <View key={`${skill.journey_id}:${skill.week_number}:${skill.topic_id}`}>
            <AppText weight="600">{skill.skill_name}</AppText>
            <AppText variant="caption">{t('study.courseEarnedSource', {
              course: skill.career_goal, week: skill.week_number,
            })}</AppText>
          </View>
        ))
      ) : <AppText>{t('study.noCourseEarnedSkills')}</AppText>)}
      <AppText variant="subtitle">{t('study.futureSkills')}</AppText>
      {comparison.data?.career_title ? (
        <AppText weight="600">{comparison.data.career_title}</AppText>
      ) : null}
      <AppText variant="caption">{t('study.gapNotice')}</AppText>
      {comparison.isPending ? (
        <AppText>{t('study.loading')}</AppText>
      ) : comparison.isError ? (
        <SecondaryButton
          label={t('study.retry')}
          onPress={() => void comparison.refetch()}
        />
      ) : targets.length ? (
        targets.map((s) => (
          <AppText key={s.catalogue_skill}>• {s.catalogue_skill}</AppText>
        ))
      ) : (
        <AppText>{t('study.noTargets')}</AppText>
      )}
      <AppText variant="subtitle">{t('study.journeyTargets')}</AppText>
      <AppText variant="caption">{t('study.targetsNotice')}</AppText>
      {journeys.isError ? (
        <SecondaryButton
          label={t('study.retry')}
          onPress={() => void journeys.refetch()}
        />
      ) : journeys.isPending ? (
        <AppText>{t('study.loading')}</AppText>
      ) : journeys.data?.journeys.length ? (
        journeys.data.journeys.map((j) => (
          <SecondaryButton
            key={j.journey_id}
            label={j.career_goal}
            onPress={() => select(j.journey_id)}
          />
        ))
      ) : (
        <AppText>{t('study.none')}</AppText>
      )}
      {selected && goal.isPending ? (
        <AppText>{t('study.loading')}</AppText>
      ) : null}
      {selected && goal.isError ? (
        <SecondaryButton
          label={t('study.retry')}
          onPress={() => void goal.refetch()}
        />
      ) : null}
      {goal.data ? (
        <View>
          <AppText weight="600">{goal.data.career_goal}</AppText>
          {[
            ...new Set([
              ...goal.data.preferences.focus_areas,
              ...(goal.data.curriculum?.modules.map((m) => m.title) ?? []),
            ]),
          ].map((v) => (
            <AppText key={v}>• {v}</AppText>
          ))}
        </View>
      ) : null}
    </View>
  );
}
