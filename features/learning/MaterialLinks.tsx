import React from 'react';
import { useAppLocale } from '@/hooks/useAppLocale';
import { videoPhase } from './courseStudioModel';
import { materialNames } from './materialNames';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText, SecondaryButton } from '@/components/ui';
import { learningApi, type Material } from '@/services/learningApi';

type LinkProps = {
  item: Pick<Material, 'id' | 'kind'>;
  owner: string;
  jid: string;
  topicTitle?: string;
};

export function MaterialLinks(props: LinkProps) {
  return props.item.kind === 'video' ? <VideoMaterial {...props} /> : <ReadyMaterialLinks {...props} />;
}

function VideoMaterial(props: LinkProps) {
  const { owner, jid, item } = props;
  const { t } = useTranslation();
  const ar = useAppLocale().language === 'ar';
  const client = useQueryClient();
  const material = useQuery({ queryKey: ['study-material', owner, jid, item.id], queryFn: () => learningApi.material(jid, item.id) });
  const id = material.data?.content.lecture_id;
  const lid = typeof id === 'string' ? id : '';
  const statusKey = ['study-video', owner, lid];
  const status = useQuery({ queryKey: statusKey, enabled: !!lid, queryFn: () => learningApi.videoStatus(lid),
    refetchInterval: q => !q.state.error && videoPhase(q.state.data) === 'waiting' ? 5000 : false });
  const phase = videoPhase(status.data);
  const retryKey = ['studio-video-retry', owner, jid, lid];
  const retrying = useMutationState({ filters: { mutationKey: retryKey, status: 'pending' } }).length > 0;
  const retry = useMutation({ mutationKey: retryKey, retry: false, mutationFn: () => learningApi.retryVideo(lid),
    onSuccess: () => client.invalidateQueries({ queryKey: statusKey }) });
  if (material.isError || status.isError || (material.data && !lid) || phase === 'missing') {
    return <View style={{ gap: 4 }}><AppText>{ar ? 'لا يتوفر ملف فيديو مؤكد بعد.' : 'No playable video could be verified yet.'}</AppText>
      <SecondaryButton compact label={t('study.retry')} onPress={() => void (material.isError || !lid ? material.refetch() : status.refetch())} /></View>;
  }
  if (phase === 'ready') return <ReadyMaterialLinks {...props} />;
  const stage = status.data?.job?.stage ?? status.data?.lecture_status;
  const msg = phase === 'failed' || phase === 'cancelled' ? t(`study.videoStages.${phase}`)
    : stage && ['queued','generating_script','generating_slides','generating_audio','generating_video','assembling','validating'].includes(stage) ? t(`study.videoStages.${stage}`)
    : ar ? 'جارٍ التحقق من حالة الفيديو…' : 'Checking video status…';
  return <View style={{ gap: 6 }}><AppText accessibilityLiveRegion="polite">{msg}</AppText>
    {phase === 'waiting' && typeof status.data?.job?.progress_percent === 'number' && <AppText muted>{t('study.generationProgress', { progress: status.data.job.progress_percent })}</AppText>}
    {(phase === 'failed' || phase === 'cancelled') && <><AppText muted>{ar ? 'قد تترتب رسوم على إعادة إنشاء الفيديو.' : 'Retrying video generation may incur provider charges.'}</AppText>
      <SecondaryButton label={ar ? 'تأكيد وإعادة إنشاء الفيديو' : 'Confirm and retry video'} loading={retrying} onPress={() => { if (!client.isMutating({ mutationKey: retryKey })) retry.mutate(); }} /></>}
    {retry.isError && <AppText accessibilityRole="alert">{t('study.failed')}</AppText>}
  </View>;
}

function ReadyMaterialLinks({ item, owner, jid, topicTitle }: LinkProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const material = useQuery({
    queryKey: ['study-material', owner, jid, item.id],
    queryFn: () => learningApi.material(jid, item.id),
    enabled: ['slides', 'bookmark'].includes(item.kind),
  });
  const c = material.data?.content;
  const name = (typeof c?.title === 'string' && c.title) || topicTitle || t(`study.${item.kind}`);
  const links = materialNames(item.kind, t(`study.${item.kind}`), name, !!c?.pdf_artifact_id);
  return <View style={{ gap: 6 }}>
    <AppText variant="caption" muted>{t('study.resourceDone')}</AppText>
    {links.map(({ format, title }) => {
      return <SecondaryButton key={format} compact label={title} onPress={() => router.push({ pathname: '/(app)/study-material', params: { jid, mid: item.id, format, title } })} />;
    })}
  </View>;
}
