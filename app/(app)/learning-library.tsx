import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText, ScreenContainer, FilterChip, SecondaryButton } from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useLearningCopy } from '@/features/learning/learningCopy';
import { learningHome, lessonRoute, overviewRoute } from '@/features/learning/lessonNavigation';
import { ResourcePanel } from '@/features/learning/ResourceShowcase';
import { MaterialLinks } from '@/features/learning/MaterialLinks';
import { learningApi } from '@/services/learningApi';

export default function LibraryScreen() {
  const { jid } = useLocalSearchParams<{jid?: string}>();
  const owner = useAuth().session?.uid ?? '';
  const copy = useLearningCopy();
  const { rowDirection } = useAppLocale();
  const { t } = useTranslation();
  const router = useRouter();
  const [choice, choose] = useState(jid);
  const list = useQuery({ queryKey: ['study-journeys', owner], queryFn: learningApi.list, enabled: !!owner });
  const journeys = list.data?.journeys ?? [];
  const id = journeys.find(j => j.journey_id === choice)?.journey_id ?? journeys[0]?.journey_id;
  const detail = useQuery({ queryKey: ['study', owner, id], queryFn: () => learningApi.get(id!), enabled: !!(owner && id) });
  const j = detail.data;
  const topics = j?.curriculum?.modules.flatMap(m => m.topics) ?? [];
  const groups = new Map<string, NonNullable<typeof j>['materials']>();
  for (const material of j?.materials ?? []) {
    const group = groups.get(material.topic) ?? [];
    group.push(material);
    groups.set(material.topic, group);
  }
  return <ScreenContainer scrollable contentStyle={{ gap: 16, maxWidth: 700, width: '100%', alignSelf: 'center' }}>
    <SecondaryButton compact label={copy.back} onPress={() => router.canGoBack() ? router.back() : router.replace(learningHome)} />
    <AppText variant="heading" accessibilityRole="header">{copy.library}</AppText><AppText muted>{copy.libraryBody}</AppText>
    {journeys.length > 1 ? <><AppText weight="600">{copy.choose}</AppText><View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
      {journeys.map(row => <FilterChip key={row.journey_id} selected={row.journey_id === id} label={row.career_goal} onPress={() => choose(row.journey_id)} />)}
    </View></> : null}
    {list.isError || detail.isError ? <><AppText accessibilityRole="alert">{t('study.loadFailedTitle')}</AppText><SecondaryButton label={t('study.retry')} onPress={() => void (list.isError ? list.refetch() : detail.refetch())} /></> : list.isPending || (id && detail.isPending) ? <AppText>{t('study.loading')}</AppText> : !id ? <ResourcePanel><AppText>{copy.noJourney}</AppText><SecondaryButton label={t('study.start')} onPress={() => router.push('/(app)/learning-journey')} /></ResourcePanel> : <>
      <AppText variant="subtitle">{j?.career_goal}</AppText>
      {j?.course_progress && <AppText muted>{t('study.lessonCount', j.course_progress)}</AppText>}
      {j?.course_progress?.is_complete && <AppText>{t('study.courseComplete')}</AppText>}
      {groups.size ? [...groups].map(([tid, materials]) => {
        const topic = topics.find(tp => tp.id === tid);
        const sourceTitle = tid === id ? j?.career_goal : topic?.title ?? j?.curriculum?.modules.find(m => m.id === tid)?.title;
        return <ResourcePanel key={tid} title={sourceTitle ?? copy.other}>
          {materials.map(item => <MaterialLinks key={item.id} item={item} jid={id} owner={owner} topicTitle={sourceTitle} />)}
          <SecondaryButton compact label={topic ? copy.source : copy.sourceJourney} onPress={() => router.push(topic ? lessonRoute(id, topic.id) : overviewRoute(id))} />
        </ResourcePanel>;
      }) : <ResourcePanel><AppText>{copy.empty}</AppText><SecondaryButton label={copy.overview} onPress={() => router.push(overviewRoute(id))} /></ResourcePanel>}
    </>}
  </ScreenContainer>;
}
