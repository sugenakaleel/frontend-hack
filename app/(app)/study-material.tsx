import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { AppText, ScreenContainer, SecondaryButton } from '@/components/ui';
import { useAuth } from '@/features';
import { useLearningCopy } from '@/features/learning/learningCopy';
import { MaterialView } from '@/features/learning/StudyTopic';
import { learningApi } from '@/services/learningApi';
import { conceptChatRoute } from '@/features/learning/resourceContent';

export default function StudyMaterialScreen() {
  const { jid, mid, title, format } = useLocalSearchParams<{ jid: string; mid: string; title?: string; format?: string }>();
  const owner = useAuth().session?.uid ?? '';
  const router = useRouter();
  const copy = useLearningCopy();
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['study-material', owner, jid, mid], queryFn: () => learningApi.material(jid, mid), enabled: !!(owner && jid && mid) });
  const detail = useQuery({ queryKey: ['study', owner, jid], queryFn: () => learningApi.get(jid), enabled: !!(owner && jid && query.data?.kind === 'mind_map') });
  const material = query.data;
  const openConcept = material?.kind === 'mind_map' && !detail.isPending ? (concept: string) => {
    router.push(conceptChatRoute(jid, concept, material.topic, detail.data?.curriculum?.modules ?? []));
  } : undefined;
  return <ScreenContainer scrollable contentStyle={{ gap: 16, maxWidth: 700, width: '100%', alignSelf: 'center' }}>
    <SecondaryButton compact style={{ alignSelf: 'flex-start' }} label={copy.back} onPress={() => router.canGoBack() ? router.back() : router.replace('/(app)/learning-library')} />
    {query.data ? <AppText variant="caption" weight="700" muted>{t(`study.${query.data.kind}`)}</AppText> : null}
    {title ? <AppText variant="subtitle" weight="700" accessibilityRole="header">{query.data && title.endsWith(` · ${t(`study.${query.data.kind}`)}`) ? title.slice(0, -(` · ${t(`study.${query.data.kind}`)}`).length) : title}</AppText> : null}
    {query.isError ? <><AppText>{t('study.materialLoadFailed')}</AppText><SecondaryButton label={t('study.retry')} onPress={() => void query.refetch()} /></>
      : query.data ? <MaterialView key={`${owner}:${mid}:${format}`} item={query.data} onConcept={openConcept} owner={owner} jid={jid} format={format} title={title} /> : <AppText>{t('study.loading')}</AppText>}
  </ScreenContainer>;
}
