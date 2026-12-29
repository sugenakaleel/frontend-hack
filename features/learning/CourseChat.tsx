import { appLogger } from '@/utils/logger';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppText, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiClientError } from '@/services/apiClient';
import { courseChatApi, type ChatTurn } from '@/services/courseChatApi';
import { appendTurn, chatError, citationRoute, turnSources, type ChatPage } from './courseChatModel';
import { StudyInput } from './StudySetup';

type Props = { owner: string; jid: string; topicId?: string; initialPrompt?: string };

export function CourseChat(props: Props) {
  if (!props.owner || !props.jid) return null;
  return <Thread key={JSON.stringify([props.owner, props.jid, props.topicId])} {...props} />;
}

function Thread({ owner, jid, topicId, initialPrompt }: Props) {
  const [draft, setDraft] = useState(initialPrompt ?? '');
  const ar = useAppLocale().language === 'ar';
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useAppTheme();
  const [savedNotes, setSavedNotes] = useState<Record<string, string>>({});
  const examples = ar ? ['اشرح فكرة من ملاحظاتي مع مثال.', 'ما التمرين الذي يساعدني على تطبيق هذا الدرس؟', 'اختبرني بسؤال من بطاقاتي التعليمية.']
    : ['Explain an idea from my notes with an example.', 'Which exercise helps me apply this lesson?', 'Quiz me using my saved flashcards.'];
  const cache = useQueryClient();
  const queryKey = ['study-chat', owner, jid, topicId ?? ''] as const;
  const history = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => courseChatApi.history(jid, topicId, pageParam),
    getNextPageParam: page => page.before ?? undefined,
  });
  const send = useMutation({
    mutationFn: (mode: 'auto' | 'lookup') => courseChatApi.send(jid, draft.trim(), topicId, mode),
    onSuccess: async (turn) => {
      await cache.cancelQueries({ queryKey, exact: true });
      cache.setQueryData<{pages: ChatPage[]; pageParams: (string | undefined)[]}>(queryKey, prev => ({
        pages: appendTurn(prev?.pages ?? [], turn), pageParams: prev?.pageParams ?? [undefined],
      }));
      setDraft('');
    },
  });
  const note = useMutation({ mutationFn: (turn: ChatTurn) => courseChatApi.saveNote(jid, turn.id, topicId),
    onSuccess: (item, turn) => {
      setSavedNotes(prev => ({ ...prev, [turn.id]: item.id }));
      void cache.invalidateQueries({ queryKey: ['study', owner, jid] });
    },
  });
  const turns = history.data?.pages.slice().reverse().flatMap(page => page.turns) ?? [];
  const sendStatus = send.error instanceof ApiClientError ? send.error.status : undefined;
  const historyStatus = history.error instanceof ApiClientError ? history.error.status : undefined;
  useEffect(() => {
    if (historyStatus === 404) appLogger.warn('[MasariChat] history_not_found status=404');
  }, [historyStatus, history.errorUpdatedAt]);
  useEffect(() => {
    if (sendStatus === 404) appLogger.warn('[MasariChat] send_not_found status=404');
  }, [sendStatus, send.error]);
  const disabled = !draft.trim() || send.isPending || !history.data || history.isFetchingNextPage || historyStatus === 401 || historyStatus === 403;
  return (
    <View style={{ padding: 16, gap: 12, borderRadius: 16, backgroundColor: theme.colors.surface }}>
      <AppText variant="subtitle">{topicId ? (ar ? 'محادثة الدرس' : 'Lesson chat') : (ar ? 'محادثة الدورة' : 'Course chat')}</AppText>
      <AppText muted>{ar ? 'اسأل عن المنهج والمواد المحفوظة، ثم افتح المصدر للتحقق أو اطرح سؤالًا متابعًا. عند غياب المدرّس، تعرض المحادثة مقتطفات دون ذكاء اصطناعي.' : 'Ask about your curriculum and saved materials. Open a source to check an answer, or ask a follow-up. Without a tutor, you’ll see a labeled lookup instead.'}</AppText>
      {!turns.length && !send.isPending && examples.map(text => <SecondaryButton compact key={text} label={text} onPress={() => setDraft(text)} />)}
      {history.isPending && <AppText muted>{ar ? 'جارٍ التحميل…' : 'Loading conversation…'}</AppText>}
      {history.isError && <AppText accessibilityRole="alert">{historyStatus !== 404 && (ar ? 'تعذّر تحميل المحادثة. ' : 'Conversation history could not load. ')}{chatError(historyStatus, ar)}</AppText>}
      {history.isError && <SecondaryButton label={ar ? 'إعادة تحميل المحادثة' : 'Retry loading conversation'} onPress={() => void history.refetch()} />}
      {history.hasNextPage && <SecondaryButton label={ar ? 'عرض الرسائل السابقة' : 'Show earlier messages'} loading={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()} />}
      {turns.map(turn => (
        <View key={turn.id} style={{ gap: 4 }}>
          <AppText weight="600">{ar ? 'أنت: ' : 'You: '}{turn.question}</AppText>
          <View style={{ padding: 12, gap: 6, backgroundColor: theme.colors.surfaceMuted, borderRadius: 12 }}>
            <AppText variant="caption" weight="700">{ar ? 'دفتر الدورة' : 'Course notebook'}</AppText>
            <AppText selectable>{turn.citations?.length ? turn.answer.replace(/\n\n(?:Source|المصدر): [^\n]*$/, '') : turn.answer}</AppText>
            {turnSources(turn, ar).map((source, i) => <SecondaryButton compact key={source.id} icon="book-outline"
              label={[`[${i + 1}]`, source.kind ? t(`study.${source.kind}`) : (ar ? 'درس' : 'Lesson'), source.label].filter(Boolean).join(' · ')}
              onPress={() => router.push(citationRoute(jid, source))} />)}
            <SecondaryButton compact icon="bookmark-outline" label={savedNotes[turn.id] ? (ar ? 'فتح الملاحظة' : 'Open saved note') : (ar ? 'حفظ كملاحظة' : 'Save to notes')}
              disabled={note.isPending} onPress={() => savedNotes[turn.id] ? router.push({pathname:'/(app)/study-material',params:{jid,mid:savedNotes[turn.id],title:turn.question}}) : note.mutate(turn)} />
            {note.isError && note.variables?.id === turn.id && <AppText accessibilityRole="alert">{ar ? 'تعذّر حفظ الملاحظة. حاول مجددًا.' : 'Could not save the note. Try again.'}</AppText>}
          </View>
        </View>
      ))}
      <StudyInput label={ar ? 'سؤالك عن المنهج' : 'Your curriculum question'} value={draft} change={text => setDraft(text.slice(0, 1600))} multiline editable={!send.isPending} />
      {send.isError && <AppText accessibilityRole="alert">{sendStatus !== 404 && (ar ? 'تعذّر تأكيد الإجابة. ' : 'No reply confirmed. ')}{chatError(sendStatus, ar)}</AppText>}
      <PrimaryButton label={ar ? 'إرسال' : 'Send question'} disabled={disabled} loading={send.isPending} onPress={() => send.mutate('auto')} />
      {sendStatus && [502, 503, 504].includes(sendStatus) ? <SecondaryButton disabled={disabled} label={ar ? 'بحث دون ذكاء اصطناعي' : 'Search sources without AI'} onPress={() => send.mutate('lookup')} /> : null}
    </View>
  );
}
