import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import { skipToken, useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText, FilterChip, PrimaryButton, SecondaryButton, StatusBadge, TouchTarget } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { apiClient, ApiClientError } from '@/services/apiClient';
import type { Detail, Material } from '@/services/learningApi';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import { MaterialLinks } from './MaterialLinks';
import { codingMode, difficulties, durations, isCurriculumFormat, studioLibrary, studioOptions, studioPath, styles, type Generation, type StudioDraft, type Tool } from './courseStudioModel';

type Props = { owner: string; journey: Detail; initialTopic?: string };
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
  const scope = initialTopic ? 'lesson' : 'course';
  const lesson = initialModule?.topics.find(l => l.id === initialTopic);
  const draft: StudioDraft = { ...({
    difficulty: (initialModule?.topics.find(l => l.id === initialTopic) ?? modules[0]?.topics[0])?.difficulty ?? 'beginner',
    language: journey.preferences.language, duration: 10, style: 'friendly_tutor', focus: '',
    includeExamples: true, includePractice: true, aspectRatio: kind === 'comic' ? '9:16' : '16:9', comicStyle: 'editorial', comicLength: 'medium',
  } as const), ...drafts?.[kind], scope };
  function update(patch: Partial<StudioDraft>) {
    client.setQueryData<Drafts>(draftKey, prev => ({ ...prev, [kind]: { ...(prev?.[kind] ?? draft), ...patch } }));
  }
  const { language, difficulty, duration, style } = draft;
  const scopeId = scope === 'course' ? jid : lesson?.id;
  const title = (scope === 'course' ? journey.career_goal : lesson?.title) ?? '';
  const fromCurriculum = isCurriculumFormat(kind) && kind !== 'comic';
  const topics = scope === 'course' ? modules.flatMap(m => m.topics) : lesson ? [lesson] : [];
  const coding = codingMode(scope, topics);
  const courseLessons = modules.reduce((count, m) => count + m.topics.length, 0);
  const weekCount = new Set([...journey.history, ...(journey.current_week ? [journey.current_week] : [])].map(w => w.week_number)).size;
  const sourceSummary = scope === 'course' ? t('study.courseStudioCoverage', { modules: modules.length, lessons: courseLessons, weeks: weekCount }) : t('study.lessonStudioCoverage');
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
  const { active, saved, empty } = studioLibrary(journey.materials, entries);
  const pending = active.some(e => e.status === 'pending' && e.run.kind === kind && e.run.scope === scope && e.run.scopeId === scopeId);
  function submit(run: Generation) {
    if (!client.isMutating({ mutationKey, predicate: m => {
      const other = m.state.variables as Generation;
      return other.kind === run.kind && other.scope === run.scope && other.scopeId === run.scopeId;
    } })) mutation.mutate(run);
  }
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
    <AppText variant="heading" accessibilityRole="header">{scope === 'lesson' ? (ar ? 'استوديو الدرس' : 'Lesson Studio') : (ar ? 'استوديو الدورة' : 'Course Studio')}</AppText>
    <AppText>{title}</AppText>
    <AppText muted>{sourceSummary}</AppText>
    {active.map(({ run, status, error }) => <View key={run.options.request_key} style={panel}>
      <AppText weight="600">{run.title} · {tr(run.kind)}</AppText>
      {status === 'pending' ? <AppText accessibilityLiveRegion="polite">{ar ? 'جارٍ الإنشاء. يمكنك مغادرة الاستوديو والعودة لاحقاً.' : 'Generating. You can leave Studio and return later.'}</AppText> : <>
        <AppText accessibilityRole="alert">{tr(error instanceof ApiClientError && [408,504].includes(error.status) ? 'providerTimeout' : error instanceof ApiClientError && error.status === 429 ? 'providerBusy' : 'failed')}</AppText>
        <SecondaryButton label={tr('retryGeneration')} onPress={() => submit(run)} />
      </>}
    </View>)}
    <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
      {(['notes','slides','quiz','mind_map','flashcards','video','audio_overview','infographic','comic','project','coding'] as const).map(tool => {
        const label = tool === 'notes' ? (ar ? 'تقارير' : 'Reports') : tr(tool);
        const isGenerating = active.some(e => e.status === 'pending' && e.run.kind === tool && e.run.scope === scope && e.run.scopeId === scopeId);
        const isSaved = saved.some(item => item.kind === tool);
        const badgeTone = isGenerating ? 'warning' : isSaved ? 'success' : 'neutral';
        const badgeLabel = isGenerating ? tr('toolGenerating') : isSaved ? tr('toolAvailable') : tr('toolCreate');
        return (
          <TouchTarget
            key={tool}
            accessibilityLabel={label}
            onPress={() => select(tool)}
            style={[
              {
                width: '48.5%',
                minHeight: 112,
                gap: 8,
                padding: 12,
                borderRadius: masariRadii.lg,
                borderWidth: 1,
                borderColor: masariColors.border,
                backgroundColor: theme.colors.surface,
                alignItems: 'stretch',
                justifyContent: 'space-between',
              },
              masariShadows.card,
            ]}>
            <View style={{ flexDirection: rowDirection, alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: masariColors.softSage, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={icons[tool]} size={20} color={theme.colors.accent} accessible={false} />
              </View>
              <StatusBadge tone={badgeTone} label={badgeLabel} />
            </View>
            <View style={{ gap: 2 }}>
              <AppText variant="bodySmall" weight="700" style={{ textAlign: ar ? 'right' : 'left' }}>{label}</AppText>
              <AppText variant="caption" muted numberOfLines={2} style={{ textAlign: ar ? 'right' : 'left' }}>{tr(`toolHelp.${tool}`)}</AppText>
            </View>
          </TouchTarget>
        );
      })}
    </View>
    {(empty || saved.length > 0) && <View style={panel}>
      <AppText weight="600" accessibilityRole="header">{ar ? 'المواد المحفوظة' : 'Saved materials'}</AppText>
      {empty && <AppText muted>{ar ? 'لا توجد مواد محفوظة هنا بعد.' : 'No materials saved here yet.'}</AppText>}
      {saved.map(item => {
        const props = { item, owner, jid, topicTitle: titles.get(item.topic) };
        const date = item.created ? new Date(item.created) : null;
        return <View key={item.id} style={{ gap: 6 }}><AppText weight="600">{item.title || props.topicTitle || tr(item.kind)}</AppText>
          <AppText variant="caption" muted>{[tr(item.kind), item.source_count ? (ar ? `عدد الدروس: ${item.source_count}` : `${item.source_count} source lesson${item.source_count === 1 ? '' : 's'}`) : '', date && Number.isFinite(date.getTime()) ? date.toLocaleDateString(ar ? 'ar' : 'en') : ''].filter(Boolean).join(' · ')}</AppText>
          <MaterialLinks {...props} />
        </View>;
      })}
    </View>}
    <Modal visible={selected !== null} transparent animationType="slide" onRequestClose={() => select(null)}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', paddingTop: insets.top + 12, backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <View accessibilityViewIsModal onAccessibilityEscape={() => select(null)} style={{ ...panel, maxHeight: '100%', paddingBottom: Math.max(insets.bottom, 14) }}>
          <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 10 }}>
            <AppText accessibilityRole="header" variant="heading" style={{ flex: 1 }}>{tr(kind)}</AppText>
            <TouchTarget accessibilityLabel={ar ? 'إغلاق' : 'Close'} onPress={() => select(null)}><Ionicons name="close" size={24} color={theme.colors.textPrimary} /></TouchTarget>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            <AppText muted>{tr(`toolHelp.${kind}`)}</AppText>
            <AppText weight="600">{title}</AppText>
            <AppText muted>{sourceSummary}</AppText>
            {kind !== 'comic' && topics.length > 1 && <><AppText weight="600">{ar ? 'الدروس المصدرية' : 'Source lessons'}</AppText>
              <View style={{flexDirection:rowDirection,flexWrap:'wrap',gap:6}}>{topics.map(topic => {
                const ids = draft.sourceLessons ?? topics.map(l => l.id);
                return <FilterChip key={topic.id} label={topic.title} selected={ids.includes(topic.id)} onPress={() => update({sourceLessons:ids.includes(topic.id)?ids.filter(id=>id!==topic.id):[...ids,topic.id]})} />;
              })}</View></>}
            {fromCurriculum ? <><AppText>{ar ? 'يستخدم هذا التنسيق محتوى المنهج المحفوظ بلغته الأصلية:' : 'This format uses the saved curriculum in its original language:'} {tr(journey.preferences.language)}</AppText>
              {kind === 'audio_overview' && <>
                <ChoiceGroup title={ar ? 'محور الحلقة' : 'Episode focus'} values={['concepts','practice','revision'] as const} selected={draft.audioFocus ?? 'concepts'} choose={audioFocus => update({audioFocus})} label={v => ({concepts: ar?'المفاهيم':'Key concepts', practice: ar?'التطبيق':'Application', revision: ar?'المراجعة':'Review'})[v]} />
                <ChoiceGroup title={ar ? 'طول الحلقة' : 'Episode length'} values={['short','standard','detailed'] as const} selected={draft.audioLength ?? 'standard'} choose={audioLength => update({audioLength})} label={v => ({short: ar?'موجز':'Brief',standard:ar?'متوسط':'Standard',detailed:ar?'مفصل':'Detailed'})[v]} />
              </>}
              <ChoiceGroup title={ar ? 'نشاط تطبيقي' : 'Practice activity'} values={['include','omit'] as const} selected={draft.includePractice ? 'include' : 'omit'} label={includeLabel} choose={v => update({ includePractice: v === 'include' })} />
            </> : <>
              <ChoiceGroup title={ar ? 'لغة المادة' : 'Material language'} values={['en','ar'] as const} selected={language} label={tr} choose={language => update({ language })} />
              {kind === 'comic' ? <>
                <AppText weight="600">{ar ? 'الدروس المصدرية' : 'Source lessons'}</AppText>
                <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 6 }}>{topics.map(topic => {
                  const ids = draft.comicSources ?? topics.map(l => l.id);
                  return <FilterChip key={topic.id} label={topic.title} selected={ids.includes(topic.id)} onPress={() => update({comicSources: ids.includes(topic.id) ? ids.filter(id => id !== topic.id) : [...ids, topic.id]})} />;
                })}</View>
                <ChoiceGroup title={ar ? 'أسلوب الرسم' : 'Art style'} values={['editorial','watercolor','kawaii'] as const} selected={draft.comicStyle ?? 'editorial'} choose={comicStyle => update({ comicStyle })} label={v => ({ editorial: ar ? 'تحريري' : 'Editorial', watercolor: ar ? 'ألوان مائية' : 'Watercolor', kawaii: ar ? 'كاواي' : 'Kawaii' })[v]} />
                <ChoiceGroup title={ar ? 'طول القصة' : 'Story length'} values={['short','medium','long'] as const} selected={draft.comicLength ?? 'medium'} choose={comicLength => update({ comicLength })} label={v => `${({short:2, medium:4, long:6})[v]} ${ar ? 'مشاهد' : 'panels'}`} />
                <ChoiceGroup title={ar ? 'تخطيط الصفحة' : 'Page layout'} values={['9:16','16:9'] as const} selected={draft.aspectRatio} choose={aspectRatio => update({ aspectRatio })} label={v => v === '9:16' ? (ar ? 'عمودي' : 'Portrait') : (ar ? 'أفقي' : 'Landscape')} />
              </> : <><ChoiceGroup title={ar ? 'الصعوبة' : 'Difficulty'} values={difficulties} selected={difficulty} label={tr} choose={difficulty => update({ difficulty })} />
              {kind === 'quiz' && <ChoiceGroup title={ar?'الحد الأقصى للأسئلة':'Maximum questions'} values={[0,3,5,10] as const} selected={draft.quizLimit ?? 0} choose={n => update({quizLimit:n || undefined})} label={n => n ? String(n) : ar?'كل الأسئلة':'Full set'} />}
              <ChoiceGroup title={kind === 'slides' ? (ar?'مدة العرض بالدقائق':'Presentation length (minutes)') : tr('duration')} values={durations} selected={duration} label={String} choose={duration => update({ duration })} />
              <ChoiceGroup title={ar ? 'أسلوب التدريس' : 'Teaching style'} values={styles} selected={style} choose={style => update({ style })} label={v => v === 'classroom_teacher' ? (ar ? 'معلّم الصف' : 'Classroom teacher') : v === 'practical_workshop_instructor' ? (ar ? 'ورشة عملية' : 'Practical workshop') : tr(v)} />
              {kind === 'notes' && <ChoiceGroup title={ar ? 'تنسيق التقرير' : 'Report format'} values={['study_guide','briefing','article'] as const} selected={draft.reportFormat ?? 'study_guide'} choose={reportFormat => update({reportFormat})} label={v => ({study_guide: ar?'دليل الدراسة':'Study guide',briefing:ar?'موجز':'Briefing',article:ar?'مقال':'Article'})[v]} />}
              {kind === 'notes' && <ChoiceGroup title={ar ? 'أمثلة واقعية' : 'Real-world examples'} values={['include','omit'] as const} selected={draft.includeExamples ? 'include' : 'omit'} label={includeLabel} choose={v => update({ includeExamples: v === 'include' })} />}
              {kind === 'video' && <View style={{flexDirection:rowDirection,flexWrap:'wrap',gap:6}}>
                <SecondaryButton compact label={ar?'شرح مركز · ٥ دقائق':'Focused lesson · 5 min'} onPress={() => update({duration:5,aspectRatio:'9:16',style:'friendly_tutor'})} />
                <SecondaryButton compact label={ar?'شرح موسّع · ١٥ دقيقة':'Wide overview · 15 min'} onPress={() => update({duration:15,aspectRatio:'16:9',style:'classroom_teacher'})} />
              </View>}
              {kind === 'video' && <ChoiceGroup title={ar ? 'أبعاد الفيديو' : 'Video layout'} values={['16:9','9:16'] as const} selected={draft.aspectRatio} label={v => v === '16:9' ? (ar ? 'أفقي' : 'Landscape') : (ar ? 'عمودي' : 'Portrait')} choose={aspectRatio => update({ aspectRatio })} />}
              </>}
              <AppText weight="600">{focusLabel}</AppText>
              <TextInput accessibilityLabel={focusLabel} value={draft.focus} multiline maxLength={240}
                onChangeText={focus => update({ focus })} style={{ minHeight: 72, padding: 10, borderWidth: 1, borderRadius: 10,
                  borderColor: theme.colors.border, color: theme.colors.textPrimary, textAlign: ar ? 'right' : 'left', textAlignVertical: 'top' }} />
              <AppText muted>{ar ? 'بتأكيد الإنشاء توافق على رسوم مزوّد الخدمة المحتملة.' : 'Confirming generation authorizes any provider charges.'}</AppText>
            </>}
            {!topics.length && <AppText>{ar ? 'يلزم وجود دروس محفوظة قبل إنشاء المواد.' : 'Generate lessons before creating study materials.'}</AppText>}
            {kind === 'coding' && coding === 'applied' && <AppText>{ar ? 'ستطبّق البرمجة على مثال من هذه الدورة.' : 'Practice coding through an example drawn from this course.'}</AppText>}
            {kind === 'coding' && coding === 'unavailable' && <AppText>{ar ? 'لا يتضمن هذا النطاق درساً برمجياً.' : 'This source has no coding lessons.'}</AppText>}
            <PrimaryButton label={`${fromCurriculum ? (ar ? 'إنشاء' : 'Generate') : (ar ? 'تأكيد وإنشاء' : 'Confirm and generate')}: ${tr(kind)}`} loading={pending}
              disabled={!owner || !scopeId || !topics.length || draft.sourceLessons?.length === 0 || (kind === 'comic' && draft.comicSources?.length === 0) || (kind === 'coding' && coding === 'unavailable')} onPress={() => {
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
