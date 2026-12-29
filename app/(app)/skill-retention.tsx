import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppHeader,
  AppText,
  EmptyState,
  FilterChip,
  ErrorState,
  LessonCard,
  LoadingSkeleton,
  ScreenContainer,
  SearchBar,
  SectionHeader,
  StatusBadge,
} from '@/components/ui';
import { ReviewControls } from '@/components/StudentReminderControls';
import { useAuth } from '@/features/auth/context/AuthContext';
import { lessonRoute } from '@/features/learning/lessonNavigation';
import { MaterialLinks } from '@/features/learning/MaterialLinks';
import { useAppLocale } from '@/hooks/useAppLocale';
import { learningApi } from '@/services/learningApi';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export default function SkillRetentionScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const { session } = useAuth();
  const owner = session?.uid ?? '';
  const [search, setSearch] = useState('');

  const journeysQuery = useQuery({
    queryKey: ['study-journeys', owner],
    queryFn: learningApi.list,
    enabled: !!owner,
  });
  const [selectedJourney, selectJourney] = useState('');
  const journeys = journeysQuery.data?.journeys;
  const firstId = journeys?.find(j => j.journey_id === selectedJourney)?.journey_id ?? journeys?.[0]?.journey_id;
  const detailQuery = useQuery({
    queryKey: ['study', owner, firstId],
    queryFn: () => learningApi.get(firstId!),
    enabled: !!(owner && firstId),
  });

  const detail = detailQuery.data;
  const q = search.trim().toLowerCase();

  const completedLessons = useMemo(() => {
    if (!detail) return [];
    const weeks = [...detail.history, ...(detail.current_week ? [detail.current_week] : [])];
    const completedIds = new Set(
      weeks
        .flatMap((w) => w.tasks)
        .filter((task) => task.status === 'completed' && task.topic_id)
        .map((task) => task.topic_id!),
    );
    const topics = detail.curriculum?.modules.flatMap((m) => m.topics) ?? [];
    return topics
      .filter((tp) => completedIds.has(tp.id))
      .filter((tp) => !q || `${tp.title} ${tp.outcome}`.toLowerCase().includes(q));
  }, [detail, q]);

  const revisionMaterials = useMemo(() => {
    if (!detail) return [];
    return detail.materials
      .filter((m) => ['notes', 'flashcards', 'quiz', 'mind_map'].includes(m.kind))
      .filter((m) => !q || `${m.title ?? ''} ${m.kind}`.toLowerCase().includes(q));
  }, [detail, q]);

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('mustaqbali.retention.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(app)'))}
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <View style={[styles.bannerCard, masariShadows.card]}>
          <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
            <StatusBadge tone="violet" icon="refresh-outline" label={t('study.refreshConceptTitle')} />
          </View>
          <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
            {t('mustaqbali.retention.subtitle')}
          </AppText>
          <View style={styles.noticeBox}>
            <Ionicons name="information-circle-outline" size={16} color={masariColors.warning} />
            <AppText variant="caption" muted style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
              {locale.isRTL ? 'اختر درساً مكتملاً للمراجعة بعد يوم. بعد كل مراجعة تزيد الفواصل إلى 3 ثم 7 ثم 14 ثم 30 ثم 60 يوماً. يمكنك تفعيل التنبيهات في الإعدادات.' : 'Schedule a completed lesson for tomorrow. Mark it reviewed when due to revisit it after 3, 7, 14, 30, then 60 days. Turn on optional alerts in Settings.'}
            </AppText>
          </View>
        </View>

        {journeys && journeys.length > 1 && <View style={{ flexDirection: locale.rowDirection, gap: 6, flexWrap: 'wrap' }}>{journeys.map(j => <FilterChip key={j.journey_id} label={j.career_goal} selected={j.journey_id === firstId} onPress={() => selectJourney(j.journey_id)} />)}</View>}
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={t('mustaqbali.retention.searchPlaceholder')}
          clearLabel={t('home.closeModal')}
        />

        {journeysQuery.isPending || (firstId && detailQuery.isPending) ? (
          <LoadingSkeleton rows={3} />
        ) : journeysQuery.isError || detailQuery.isError ? (
          <ErrorState
            title={t('study.loadFailedTitle')}
            message={t('study.loadFailedBody')}
            retryLabel={t('study.retry')}
            onRetry={() => void (journeysQuery.isError ? journeysQuery.refetch() : detailQuery.refetch())}
          />
        ) : completedLessons.length === 0 && revisionMaterials.length === 0 ? (
          <EmptyState
            icon="refresh-outline"
            title={t('mustaqbali.retention.emptyTitle')}
            description={t('mustaqbali.retention.emptyBody')}
            actionLabel={t('mustaqbali.roadmap.openLearning')}
            onAction={() => router.replace({ pathname: '/(app)', params: { tab: 'learning' } })}
          />
        ) : (
          <>
            {completedLessons.length > 0 && detail ? (
              <View style={styles.section}>
                <SectionHeader title={t('mustaqbali.retention.completedTopics')} />
                <View style={styles.listGap}>
                  {completedLessons.map((tp, idx) => (
                    <View key={tp.id} style={styles.materialCard}>
                    <LessonCard
                      lessonNumber={idx + 1}
                      title={tp.title}
                      subtitle={tp.outcome}
                      durationLabel={t('study.minutes', { n: tp.estimated_minutes })}
                      status="completed"
                      statusLabel={t('study.refreshConceptAction')}
                      onPress={() => router.push(lessonRoute(detail.journey_id, tp.id))}
                    />
                    <ReviewControls owner={owner} journey={detail.journey_id} topic={tp.id} />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {revisionMaterials.length > 0 && detail ? (
              <View style={styles.section}>
                <SectionHeader title={t('mustaqbali.retention.savedMaterials')} />
                <View style={styles.listGap}>
                  {revisionMaterials.map((item) => (
                    <View key={item.id} style={[styles.materialCard, masariShadows.card]}>
                      <MaterialLinks
                        item={item}
                        jid={detail.journey_id}
                        owner={owner}
                        topicTitle={detail.career_goal}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </>
        )}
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
    gap: 16,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  bannerCard: {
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
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.warningBg,
    borderWidth: 1,
    borderColor: masariColors.warningBorder,
  },
  flexOne: {
    flex: 1,
  },
  section: {
    gap: 10,
  },
  listGap: {
    gap: 10,
  },
  materialCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 14,
  },
});
