import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText, ScreenContainer, SecondaryButton } from '@/components/ui';
import { useAuth } from '@/features';
import { StudyTopic } from '@/features/learning/StudyTopic';
import { useLearningCopy } from '@/features/learning/learningCopy';
import { learningHome, overviewRoute } from '@/features/learning/lessonNavigation';
import { useRememberLesson } from '@/features/learning/lessonVisit';
import { learningApi } from '@/services/learningApi';

export default function LessonScreen() {
  const { jid, tid, section, tool } = useLocalSearchParams<{jid?: string; tid?: string; section?: string; tool?: string}>();
  const owner = useAuth().session?.uid ?? '';
  const { t } = useTranslation();
  const copy = useLearningCopy();
  const router = useRouter();
  const query = useQuery({ queryKey: ['study', owner, jid], queryFn: () => learningApi.get(jid!), enabled: !!(owner && jid && tid) });
  const module = query.data?.curriculum?.modules.find(m => m.topics.some(tp => tp.id === tid));
  const topic = module?.topics.find(tp => tp.id === tid);
  useRememberLesson(owner, jid, topic?.id);
  return <ScreenContainer scrollable contentStyle={{ gap: 14, maxWidth: 700, width: '100%', alignSelf: 'center' }}>
    <SecondaryButton compact label={copy.back} onPress={() => router.canGoBack() ? router.back() : router.replace(jid ? overviewRoute(jid) : learningHome)} />
    {query.data && topic ? <>
      <AppText variant="caption" muted>{query.data.career_goal} · {module?.title}</AppText>
      <SecondaryButton compact icon="chatbubble-outline" label={t('study.askLesson')} onPress={() => router.push({pathname: '/(app)/learning-journey', params: {id: jid!, tab: 'chat', topic: topic.id}})} />
      <SecondaryButton compact icon="create-outline" label={t('study.createResource')} onPress={() => router.push({pathname: '/(app)/learning-journey', params: {id: jid!, tab: 'studio', topic: topic.id}})} />
      <StudyTopic key={`${owner}:${jid}:${tid}`} owner={owner} journey={query.data} topic={topic} initialSection={section} initialTool={tool} />
    </> : query.isError ? <><AppText accessibilityRole="alert">{t('study.loadFailedTitle')}</AppText><SecondaryButton label={t('study.retry')} onPress={() => void query.refetch()} /></> : <AppText>{jid && tid && query.isPending ? t('study.loading') : copy.unavailable}</AppText>}
    {jid ? <SecondaryButton icon="map-outline" label={copy.overview} onPress={() => router.navigate(overviewRoute(jid))} /> : null}
  </ScreenContainer>;
}
