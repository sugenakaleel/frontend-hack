import React, { useState } from 'react';
import { View } from 'react-native';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppText, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { courseChatApi } from '@/services/courseChatApi';
import { StudyInput } from './StudySetup';

type Props = { owner: string; jid: string; topicId?: string; initialPrompt?: string };

export function CourseChat(props: Props) {
  if (!props.owner || !props.jid) return null;
  return <Thread key={JSON.stringify([props.owner, props.jid, props.topicId])} {...props} />;
}

function Thread({ owner, jid, topicId, initialPrompt }: Props) {
  const [draft, setDraft] = useState(initialPrompt ?? '');
  const ar = useAppLocale().language === 'ar';
  const theme = useAppTheme();
  const cache = useQueryClient();
  const queryKey = ['study-chat', owner, jid, topicId ?? ''] as const;
  const history = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => courseChatApi.history(jid, topicId, pageParam),
    getNextPageParam: page => page.before ?? undefined,
  });
  const send = useMutation({
    mutationFn: (question: string) => courseChatApi.send(jid, question, topicId),
    onSuccess: async () => {
      setDraft('');
      await cache.invalidateQueries({ queryKey, exact: true });
    },
  });
  const turns = history.data?.pages.slice().reverse().flatMap(page => page.turns) ?? [];
  return (
    <View style={{ padding: 16, gap: 12, borderRadius: 16, backgroundColor: theme.colors.surface }}>
      <AppText variant="subtitle">{topicId ? (ar ? 'محادثة الدرس' : 'Lesson chat') : (ar ? 'محادثة الدورة' : 'Course chat')}</AppText>
      <AppText muted>{ar ? 'اطلب شرحًا أو مثالًا أو تمرينًا من دروسك. إذا لم يُضبط المدرّس، سترى نتيجة بحث في المنهج بدلًا منه.' : 'Ask for an explanation, example, or practice question about your lessons. If the tutor isn’t configured, you’ll see a labeled curriculum lookup instead.'}</AppText>
      {history.isPending && <AppText muted>{ar ? 'جارٍ التحميل…' : 'Loading conversation…'}</AppText>}
      {history.isError && <SecondaryButton label={ar ? 'إعادة تحميل المحادثة' : 'Retry loading conversation'} onPress={() => void history.refetch()} />}
      {history.hasNextPage && <SecondaryButton label={ar ? 'عرض الرسائل السابقة' : 'Show earlier messages'} loading={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()} />}
      {turns.map(turn => (
        <View key={turn.id} style={{ gap: 4 }}>
          <AppText weight="600">{ar ? 'أنت: ' : 'You: '}{turn.question}</AppText>
          <AppText selectable>{turn.answer}</AppText>
        </View>
      ))}
      <StudyInput label={ar ? 'سؤالك عن المنهج' : 'Your curriculum question'} value={draft} change={text => setDraft(text.slice(0, 1600))} multiline editable={!send.isPending} />
      {send.isError && <AppText muted>{ar ? 'تعذّر الإرسال. حاول مرة أخرى.' : 'Could not send your question. Try again.'}</AppText>}
      <PrimaryButton label={ar ? 'إرسال' : 'Send question'} disabled={!draft.trim() || history.isPending || history.isError || send.isPending} loading={send.isPending} onPress={() => send.mutate(draft.trim())} />
    </View>
  );
}
