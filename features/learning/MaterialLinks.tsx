import React from 'react';
import { materialNames } from './materialNames';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText, SecondaryButton } from '@/components/ui';
import { learningApi, type Material } from '@/services/learningApi';

export function MaterialLinks({ item, owner, jid, topicTitle }: {
  item: Pick<Material, 'id' | 'kind'>;
  owner: string;
  jid: string;
  topicTitle?: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const material = useQuery({
    queryKey: ['study-material', owner, jid, item.id],
    queryFn: () => learningApi.material(jid, item.id),
    enabled: ['slides', 'video', 'bookmark'].includes(item.kind),
  });
  const c = material.data?.content;
  const lid = typeof c?.lecture_id === 'string' ? c.lecture_id : '';
  const status = useQuery({
    queryKey: ['study-video', owner, lid],
    queryFn: () => learningApi.videoStatus(lid),
    enabled: item.kind === 'video' && !!lid,
    refetchInterval: q => q.state.error || ['completed', 'failed', 'cancelled'].includes(q.state.data?.job?.status ?? q.state.data?.lecture_status ?? '') ? false : 5000,
  });
  const name = (typeof c?.title === 'string' && c.title) || topicTitle || t(`study.${item.kind}`);
  const stage = status.data?.job?.status ?? status.data?.lecture_status;
  const label = item.kind !== 'video' || status.data?.final_mp4_artifact_id ? 'study.resourceDone'
    : stage === 'failed' || stage === 'cancelled' ? `study.videoStages.${stage}`
    : status.isError || material.isError ? 'study.materialLoadFailed' : 'study.generationInProgress';
  const links = materialNames(item.kind, t(`study.${item.kind}`), name, !!c?.pdf_artifact_id);
  return <View style={{ gap: 6 }}>
    <AppText variant="caption" muted>{t(label)}</AppText>
    {links.map(({ format, title }) => {
      return <SecondaryButton key={format} compact label={title} onPress={() => router.push({ pathname: '/(app)/study-material', params: { jid, mid: item.id, format, title } })} />;
    })}
  </View>;
}
