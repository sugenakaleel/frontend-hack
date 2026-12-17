import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import { skipToken, useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText, FilterChip, PrimaryButton, SecondaryButton, TouchTarget } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { apiClient, ApiClientError } from '@/services/apiClient';
import { learningApi, type Detail, type Material } from '@/services/learningApi';
import { MaterialLinks } from './MaterialLinks';
import { difficulties, durations, isCurriculumFormat, studioOptions, studioPath, styles, tools, videoPhase, type Generation, type StudioDraft, type Tool } from './courseStudioModel';

type Props = { owner: string; journey: Detail; initialTopic?: string };
type LinkProps = React.ComponentProps<typeof MaterialLinks>;
const icons: Record<Tool, React.ComponentProps<typeof Ionicons>['name']> = {
  notes: 'document-text-outline', slides: 'easel-outline', quiz: 'help-circle-outline',
  mind_map: 'git-network-outline', flashcards: 'albums-outline', video: 'videocam-outline',
  audio_overview: 'headset-outline', infographic: 'bar-chart-outline', comic: 'images-outline',
  project: 'briefcase-outline', coding: 'code-slash-outline',
};

function ChoiceGroup<T extends string | number>({ title, values, selected, label, choose }: {
  title: string; values: readonly T[]; selected: T; label: (v: T) => string; choose: (v: T) => void;
}) {
  const { rowDirection } = useAppLocale();
  return <View style={{ gap: 6 }}><AppText weight="600">{title}</AppText>
    <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 6 }}>
      {values.map(v => <FilterChip key={v} label={label(v)} selected={v === selected} onPress={() => choose(v)} />)}
    </View>
  </View>;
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
      <SecondaryButton compact label={t('study.retry')} onPress={() => void (lid ? status.refetch() : material.refetch())} /></View>;
  }
  if (phase === 'ready') return <MaterialLinks {...props} />;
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

export function CourseStudio(props: Props) {
  return <Studio key={JSON.stringify([props.owner, props.journey.journey_id, props.initialTopic])} {...props} />;
}

function Studio({ owner, journey, initialTopic }: Props) {
  const { t } = useTranslation();
  const { language: uiLanguage, rowDirection } = useAppLocale();
  const ar = uiLanguage === 'ar';
  const theme = useAppTheme();
  const client = useQueryClient();
  const jid = journey.journey_id;
  const modules = (journey.curriculum?.modules ?? []).filter(m => m.topics.length);
  const initialModule = modules.find(m => m.topics.some(l => l.id === initialTopic));
  const insets = useSafeAreaInsets();
  const [selected, select] = useState<Tool | null>(null);
  type Drafts = Partial<Record<Tool, StudioDraft>>;
  const draftKey = ['studio-drafts', owner, jid, initialTopic ?? null];
  const { data: drafts } = useQuery<Drafts>({ queryKey: draftKey, queryFn: skipToken, gcTime: Infinity });
  const kind = selected ?? 'notes';
  const draft: StudioDraft = drafts?.[kind] ?? {
    scope: initialModule ? 'lesson' : 'course', moduleId: initialModule?.id ?? modules[0]?.id, lessonId: initialTopic,
    difficulty: (initialModule?.topics.find(l => l.id === initialTopic) ?? modules[0]?.topics[0])?.difficulty ?? 'beginner',
    language: journey.preferences.language, duration: 10, style: 'friendly_tutor', focus: '',
    includeExamples: true, includePractice: true, aspectRatio: '16:9',
  };
  function update(patch: Partial<StudioDraft>) {
    client.setQueryData<Drafts>(draftKey, prev => ({ ...prev, [kind]: { ...(prev?.[kind] ?? draft), ...patch } }));
  }
  const { scope, moduleId, lessonId, language, difficulty, duration, style } = draft;
  const mod = modules.find(m => m.id === moduleId) ?? modules[0];
  const lesson = mod?.topics.find(l => l.id === lessonId) ?? mod?.topics[0];
  const scopeId = scope === 'course' ? jid : scope === 'module' ? mod?.id : lesson?.id;
  const title = (scope === 'course' ? journey.career_goal : scope === 'module' ? mod?.title : lesson?.title) ?? '';
  const fromCurriculum = isCurriculumFormat(kind);
  const topics = scope === 'course' ? modules.flatMap(m => m.topics) : scope === 'module' ? mod?.topics ?? [] : lesson ? [lesson] : [];
  const canCode = topics.some(l => l.coding_relevant);
  const mutationKey = ['studio-generate', owner, jid];
  const mutation = useMutation({ mutationKey, retry: false,
    mutationFn: (run: Generation) => apiClient.request<Material>(studioPath(jid, run), { method: 'POST', body: run.options, timeoutMs: 160000 }),
    onSuccess: item => {
      client.setQueryData(['study-material', owner, jid, item.id], item);
      const queryKey = ['study', owner, jid];
      client.setQueryData<Detail>(queryKey, prev => prev && !prev.materials.some(m => m.id === item.id) ? { ...prev, materials: [item, ...prev.materials] } : prev);
      void client.invalidateQueries({ queryKey });
    },
  });
  const entries = useMutationState({ filters: { mutationKey, exact: true }, select: m => ({
    run: m.state.variables as Generation, status: m.state.status, error: m.state.error, result: m.state.data as Material | undefined,
  }) });
  const latest = new Map(entries.map(e => [e.run.options.request_key, e]));
  const active = [...latest.values()].filter(e => e.status === 'pending' || e.status === 'error');
  const pending = active.some(e => e.status === 'pending' && e.run.kind === kind && e.run.scope === scope && e.run.scopeId === scopeId);
  function submit(run: Generation) {
    if (!client.isMutating({ mutationKey, predicate: m => {
      const other = m.state.variables as Generation;
      return other.kind === run.kind && other.scope === run.scope && other.scopeId === run.scopeId;
    } })) mutation.mutate(run);
  }
  const materials = new Map(journey.materials.map(item => [item.id, item]));
  for (const { result } of entries) if (result) materials.set(result.id, result);
  const saved = [...materials.values()].filter(m => m.kind !== 'attempt');
  const titles = new Map([[jid, journey.career_goal]]);
  for (const module of modules) {
    titles.set(module.id, module.title);
    for (const topic of module.topics) titles.set(topic.id, topic.title);
  }
  const tr = (key: string) => t(`study.${key}`);
  const focusLabel = ar ? 'تعليمات التركيز (اختياري)' : 'Focus instructions (optional)';
  const includeLabel = (v: 'include' | 'omit') => v === 'include' ? (ar ? 'تضمين' : 'Include') : (ar ? 'استبعاد' : 'Omit');
  const panel = { padding: 14, gap: 12, borderRadius: 16, backgroundColor: theme.colors.surface };
  return <View style={{ gap: 16 }}>
    <AppText variant="heading" accessibilityRole="header">{ar ? 'استوديو الدورة' : 'Course Studio'}</AppText>
    <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 }}>
      {tools.map(tool => <TouchTarget key={tool} accessibilityLabel={tr(tool)} onPress={() => select(tool)}
        style={{ width: '49%', gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }}>
        <Ionicons name={icons[tool]} size={25} color={theme.colors.accent} accessible={false} />
        <AppText weight="600" style={{ textAlign: 'center' }}>{tr(tool)}</AppText>
      </TouchTarget>)}
    </View>
    <View style={panel}>
      <AppText weight="600" accessibilityRole="header">{ar ? 'المواد المحفوظة' : 'Saved materials'}</AppText>
      {!saved.length && <AppText muted>{ar ? 'لا توجد مواد محفوظة هنا بعد.' : 'No materials saved here yet.'}</AppText>}
      {saved.map(item => {
        const props = { item, owner, jid, topicTitle: titles.get(item.topic) };
        return <View key={item.id} style={{ gap: 6 }}><AppText weight="600">{[props.topicTitle, tr(item.kind)].filter(Boolean).join(' · ')}</AppText>
          {item.kind === 'video' ? <VideoMaterial {...props} /> : <MaterialLinks {...props} />}
        </View>;
      })}
    </View>
    {active.map(({ run, status, error }) => <View key={run.options.request_key} style={panel}>
      <AppText weight="600">{run.title} · {tr(run.kind)}</AppText>
      {status === 'pending' ? <AppText accessibilityLiveRegion="polite">{ar ? 'جارٍ الإنشاء. يمكنك مغادرة الاستوديو والعودة لاحقاً.' : 'Generating. You can leave Studio and return later.'}</AppText> : <>
        <AppText accessibilityRole="alert">{tr(error instanceof ApiClientError && [408,504].includes(error.status) ? 'providerTimeout' : error instanceof ApiClientError && error.status === 429 ? 'providerBusy' : 'failed')}</AppText>
        <SecondaryButton label={tr('retryGeneration')} onPress={() => submit(run)} />
      </>}
    </View>)}
    <Modal visible={selected !== null} transparent animationType="slide" onRequestClose={() => select(null)}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', paddingTop: insets.top + 12, backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <View accessibilityViewIsModal onAccessibilityEscape={() => select(null)} style={{ ...panel, maxHeight: '100%', paddingBottom: Math.max(insets.bottom, 14) }}>
          <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 10 }}>
            <AppText accessibilityRole="header" variant="heading" style={{ flex: 1 }}>{tr(kind)}</AppText>
            <TouchTarget accessibilityLabel={ar ? 'إغلاق' : 'Close'} onPress={() => select(null)}><Ionicons name="close" size={24} color={theme.colors.textPrimary} /></TouchTarget>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            <AppText muted>{tr(`toolHelp.${kind}`)}</AppText>
            <ChoiceGroup title={ar ? 'مصدر المحتوى' : 'Content source'} values={['course','module','lesson'] as const} selected={scope} choose={scope => update({ scope })}
              label={s => ({ course: ar ? 'الدورة كاملة' : 'Whole course', module: ar ? 'وحدة' : 'Module', lesson: ar ? 'درس' : 'Lesson' })[s]} />
            {scope !== 'course' && mod && <ChoiceGroup title={ar ? 'اختر الوحدة' : 'Select module'} values={modules.map(m => m.id)} selected={mod.id} label={id => modules.find(m => m.id === id)!.title} choose={moduleId => update({ moduleId, lessonId: undefined })} />}
            {scope === 'lesson' && lesson && mod && <ChoiceGroup title={ar ? 'اختر الدرس' : 'Select lesson'} values={mod.topics.map(l => l.id)} selected={lesson.id} label={id => mod.topics.find(l => l.id === id)!.title} choose={lessonId => update({ lessonId })} />}
            <AppText muted>{title}</AppText>
            {fromCurriculum ? <><AppText>{ar ? 'يستخدم هذا التنسيق محتوى المنهج المحفوظ بلغته الأصلية:' : 'This format uses the saved curriculum in its original language:'} {tr(journey.preferences.language)}</AppText>
              <ChoiceGroup title={ar ? 'نشاط تطبيقي' : 'Practice activity'} values={['include','omit'] as const} selected={draft.includePractice ? 'include' : 'omit'} label={includeLabel} choose={v => update({ includePractice: v === 'include' })} />
            </> : <>
              <ChoiceGroup title={ar ? 'لغة المادة' : 'Material language'} values={['en','ar'] as const} selected={language} label={tr} choose={language => update({ language })} />
              <ChoiceGroup title={ar ? 'الصعوبة' : 'Difficulty'} values={difficulties} selected={difficulty} label={tr} choose={difficulty => update({ difficulty })} />
              <ChoiceGroup title={tr('duration')} values={durations} selected={duration} label={String} choose={duration => update({ duration })} />
              <ChoiceGroup title={ar ? 'أسلوب التدريس' : 'Teaching style'} values={styles} selected={style} choose={style => update({ style })} label={v => v === 'classroom_teacher' ? (ar ? 'معلّم الصف' : 'Classroom teacher') : v === 'practical_workshop_instructor' ? (ar ? 'ورشة عملية' : 'Practical workshop') : tr(v)} />
              {kind === 'notes' && <ChoiceGroup title={ar ? 'أمثلة واقعية' : 'Real-world examples'} values={['include','omit'] as const} selected={draft.includeExamples ? 'include' : 'omit'} label={includeLabel} choose={v => update({ includeExamples: v === 'include' })} />}
              {kind === 'video' && <ChoiceGroup title={ar ? 'أبعاد الفيديو' : 'Video layout'} values={['16:9','9:16'] as const} selected={draft.aspectRatio} label={v => v === '16:9' ? (ar ? 'أفقي' : 'Landscape') : (ar ? 'عمودي' : 'Portrait')} choose={aspectRatio => update({ aspectRatio })} />}
              <AppText weight="600">{focusLabel}</AppText>
              <TextInput accessibilityLabel={focusLabel} value={draft.focus} multiline maxLength={240}
                onChangeText={focus => update({ focus })} style={{ minHeight: 72, padding: 10, borderWidth: 1, borderRadius: 10,
                  borderColor: theme.colors.border, color: theme.colors.textPrimary, textAlign: ar ? 'right' : 'left', textAlignVertical: 'top' }} />
              <AppText muted>{ar ? 'بتأكيد الإنشاء توافق على رسوم مزوّد الخدمة المحتملة.' : 'Confirming generation authorizes any provider charges.'}</AppText>
            </>}
            {!topics.length && <AppText>{ar ? 'يلزم وجود دروس محفوظة قبل إنشاء المواد.' : 'Generate lessons before creating study materials.'}</AppText>}
            {kind === 'coding' && !canCode && <AppText>{ar ? 'لا يتضمن هذا النطاق درساً برمجياً.' : 'This source has no coding lessons.'}</AppText>}
            <PrimaryButton label={`${fromCurriculum ? (ar ? 'إنشاء' : 'Generate') : (ar ? 'تأكيد وإنشاء' : 'Confirm and generate')}: ${tr(kind)}`} loading={pending}
              disabled={!owner || !scopeId || !topics.length || (kind === 'coding' && !canCode)} onPress={() => {
                if (!scopeId) return;
                submit({ scope, scopeId, title, kind, options: studioOptions(kind, draft, journey.preferences.language, randomUUID()) });
                select(null);
              }} />
            <SecondaryButton label={ar ? 'إغلاق والإنشاء لاحقاً' : 'Close and generate later'} onPress={() => select(null)} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </View>;
}
