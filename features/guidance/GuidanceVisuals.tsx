import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import { apiClient } from '@/services/apiClient';
import type { ApiRequestOptions } from '@/types/api';
import { optionQuestion } from './visualQuestions';

const copy = {
  en: { title: 'Career explorer', intro: 'Turn this conversation into a map of career options and small steps you can try.',
    create: 'Build my career map', map: 'Mind map', compare: 'Compare', plan: 'Roadmap', skills: 'Skills to explore',
    work: 'Everyday work', tradeoff: 'What to weigh',
    hint: 'Choose a branch to see its skills and workspace.', show: 'View saved illustration', image: 'Generate career illustration',
    alt: 'Illustrated workspace', working: 'Working…', error: 'Could not finish. Check your connection and try again.',
    retry: 'Reload saved map', refresh: 'Create an updated map', confirm: 'Replace this map and its saved progress?',
    yes: 'Replace map', no: 'Keep map', completed: 'steps complete', ai: 'AI-generated exploration · not a career assessment' },
  ar: { title: 'مستكشف المسارات المهنية', intro: 'حوّل هذه المحادثة إلى خريطة للخيارات المهنية وخطوات صغيرة يمكنك تجربتها.',
    create: 'إنشاء خريطتي المهنية', map: 'الخريطة الذهنية', compare: 'المقارنة', plan: 'خطة العمل', skills: 'مهارات للاستكشاف',
    work: 'العمل اليومي', tradeoff: 'ما ينبغي موازنته',
    hint: 'اختر فرعاً للاطلاع على مهاراته وبيئة العمل.', show: 'عرض الرسم المحفوظ', image: 'إنشاء رسم توضيحي للمهنة',
    alt: 'رسم توضيحي لبيئة العمل', working: 'جارٍ التنفيذ…', error: 'تعذّر إتمام العملية. تحقق من اتصالك وحاول مجدداً.',
    retry: 'إعادة تحميل الخريطة المحفوظة', refresh: 'إنشاء خريطة محدّثة', confirm: 'هل تريد استبدال الخريطة والتقدم المحفوظ فيها؟',
    yes: 'استبدال الخريطة', no: 'الاحتفاظ بالخريطة', completed: 'خطوات مكتملة', ai: 'استكشاف بالذكاء الاصطناعي · وليس تقييماً مهنياً' },
};
type Lang = keyof typeof copy;
type Mode = 'map' | 'compare' | 'plan';
type Board = { id: string; title: string; options: { role: string; daily_work: string; tradeoff: string; skills: string[]; roadmap: string[] }[];
  checked: [number, number][]; illustrated: number[] };
type Props = { threadId: string; language: string };

export default function GuidanceVisuals({ threadId, language }: Props) {
  const lang = language.startsWith('ar') ? 'ar' : 'en';
  return <Explorer key={`${threadId}:${lang}`} threadId={threadId} lang={lang} />;
}

type ActionProps = { label: string; onPress: () => void; busy: boolean; lang: Lang; selected?: boolean; checked?: boolean; expanded?: boolean };
function Action({ label, onPress, busy, lang, ...state }: ActionProps) {
  const { colors, typography } = useAppTheme();
  return <Pressable onPress={onPress} disabled={busy} accessibilityRole={state.checked === undefined ? 'button' : 'checkbox'}
    accessibilityLabel={label} accessibilityState={{ ...state, disabled: busy }} style={({ pressed }) => [s.action, {
      backgroundColor: state.selected || state.checked ? colors.accentSoft : colors.surfaceMuted, opacity: pressed || busy ? 0.72 : 1 }]}>
    <Text style={[typography.body, { color: colors.textPrimary, textAlign: lang === 'ar' ? 'right' : 'left' }]}>{state.checked === undefined ? '' : state.checked ? '☑  ' : '☐  '}{label}</Text>
  </Pressable>;
}

function Explorer({ threadId, lang }: { threadId: string; lang: Lang }) {
  const t = copy[lang];
  const { colors, typography } = useAppTheme();
  const [board, setBoard] = useState<Board | null>(null);
  const [mode, setMode] = useState<Mode>('map');
  const [branch, setBranch] = useState<number | null>(1);
  const [images, setImages] = useState<Record<number, string>>({});
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const current = useRef<AbortController | null>(null);
  const path = `/api/v1/guidance/threads/${encodeURIComponent(threadId)}/visuals`;
  const run = useCallback(async <T,>(suffix: string, options: ApiRequestOptions, apply: (data: T) => void) => {
    if (current.current) return;
    const request = new AbortController(); current.current = request;
    setBusy(true); setError(false);
    try {
      const data = await apiClient.request<T>(path + suffix, { ...options, signal: request.signal, appLanguage: lang, timeoutMs: 95000 });
      if (!request.signal.aborted) apply(data);
    } catch { if (!request.signal.aborted) setError(true); }
    finally { if (current.current === request) { current.current = null; setBusy(false); } }
  }, [path, lang]);
  const load = useCallback(() => run<{ visual: Board | null }>('', {}, data => {
    setBoard(data.visual); setLoaded(true); setImages({}); setConfirm(false);
  }), [run]);
  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => { if (mounted) void load(); });
    return () => { mounted = false; current.current?.abort(); current.current = null; };
  }, [load]);
  const generate = () => run<Board>('', { method: 'POST', body: { language: lang } }, next => {
    setBoard(next); setImages({}); setBranch(1); setMode('map'); setConfirm(false);
  });
  const illustrate = (n: number) => {
    if (!board) return;
    void run<{ uri: string }>(`/${board.id}/options/${n}/illustration`, { method: board.illustrated.includes(n) ? 'GET' : 'POST' }, data => {
      setImages(previous => ({ ...previous, [n]: data.uri }));
      setBoard({ ...board, illustrated: [...new Set([...board.illustrated, n])] });
    });
  };
  const align = { textAlign: lang === 'ar' ? 'right' as const : 'left' as const };
  const text = [typography.body, { color: colors.textPrimary }, align];
  const caption = [typography.caption, { color: colors.textSecondary }, align];
  const controls = { busy, lang };
  const number = (n: number) => n.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en');
  return <View style={[s.panel, { direction: lang === 'ar' ? 'rtl' : 'ltr', borderColor: colors.border, backgroundColor: colors.surface }]}>
    <Text accessibilityRole="header" style={[typography.title, { color: colors.textPrimary }, align]}>{t.title}</Text>
    <Text style={caption}>{t.ai}</Text>
    {busy && <Text accessibilityLiveRegion="polite" style={text}>{t.working}</Text>}
    {error && <><Text accessibilityRole="alert" style={text}>{t.error}</Text><Action {...controls} label={t.retry} onPress={load} /></>}
    {!board && loaded && <><Text style={text}>{t.intro}</Text><Action {...controls} label={t.create} onPress={generate} /></>}
    {board && <>
      <View style={[s.root, { backgroundColor: colors.accentSoft }]}><Text accessibilityRole="header" style={[typography.subtitle, { color: colors.textPrimary }, align]}>{board.title}</Text></View>
      <View style={s.row}>{(['map', 'compare', 'plan'] as const).map(key => <Action key={key} {...controls} label={t[key]} onPress={() => setMode(key)} selected={mode === key} />)}</View>
      {mode === 'map' && <Text style={caption}>{t.hint}</Text>}
      {board.options.map((option, index) => {
        const n = index + 1, label = `${number(n)} · ${option.role}`;
        return <View key={n} style={[s.branch, { borderStartColor: colors.accent, backgroundColor: colors.background }]}>
          {mode === 'map' ? <><Action {...controls} label={label} onPress={() => setBranch(branch === n ? null : n)} expanded={branch === n} />
            {branch === n && <><Text style={text}>{option.daily_work}</Text><Text style={caption}>{t.skills}</Text>
              <View style={s.row}>{option.skills.map((skill, i) => <Text key={i} style={[s.chip, caption, { backgroundColor: colors.surfaceMuted }]}>{skill}</Text>)}</View>
              {images[n] ? <Image accessible accessibilityRole="image" accessibilityLabel={`${t.alt}: ${option.role}`} source={{ uri: images[n] }} resizeMode="contain" style={s.image} />
                : <Action {...controls} label={board.illustrated.includes(n) ? t.show : t.image} onPress={() => illustrate(n)} />}</>}
          </> : <><Text accessibilityRole="header" style={[typography.subtitle, { color: colors.textPrimary }, align]}>{label}</Text>
            {mode === 'compare' ? <><Text style={caption}>{t.work}</Text><Text style={text}>{option.daily_work}</Text>
              <Text style={caption}>{t.tradeoff}</Text><Text style={text}>{option.tradeoff}</Text></> : <>
              <Text style={caption}>{number(board.checked.filter(([id]) => id === n).length)} / {number(option.roadmap.length)} {t.completed}</Text>
              {option.roadmap.map((step, i) => {
                const checked = board.checked.some(([id, j]) => id === n && j === i + 1);
                return <Action key={i} {...controls} label={`${number(i + 1)} · ${step}`} checked={checked} onPress={() => void run<Board>(`/${board.id}/options/${n}/steps/${i + 1}`,
                  { method: 'PUT', body: { checked: !checked } }, setBoard)} />;
              })}</>}
          </>}
        </View>;
      })}
      <Text style={text}>{optionQuestion(board.options.map(option => option.role), lang)}</Text>
      {confirm ? <><Text accessibilityRole="alert" style={text}>{t.confirm}</Text><View style={s.row}><Action {...controls} label={t.no} onPress={() => setConfirm(false)} /><Action {...controls} label={t.yes} onPress={generate} /></View></>
        : <Action {...controls} label={t.refresh} onPress={() => setConfirm(true)} />}
    </>}
  </View>;
}

const s = StyleSheet.create({
  panel: { padding: 16, gap: 12, borderRadius: 18, borderWidth: 1 }, root: { padding: 14, borderRadius: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, branch: { padding: 12, gap: 8, borderRadius: 10, borderStartWidth: 3, marginStart: 8 },
  action: { minHeight: 48, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, maxWidth: '100%' }, image: { width: '100%', aspectRatio: 1.5 },
});
