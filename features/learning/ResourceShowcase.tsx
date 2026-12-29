import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { AppText, SecondaryButton } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppLocale } from '@/hooks/useAppLocale';
import type { Material } from '@/services/learningApi';
import { conceptMap, flashcards, lines, record, reportContent, rows, text } from './resourceContent';

export function ResourcePanel({ title, children, tinted = false }: { title?: string; children?: React.ReactNode; tinted?: boolean }) {
  const { colors } = useAppTheme();
  return <View style={{ padding: 16, gap: 10, backgroundColor: tinted ? colors.surfaceMuted : colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 18 }}>
    {title ? <AppText variant="subtitle" weight="700">{title}</AppText> : null}
    {children}
  </View>;
}

function Points({ values, numbered = false }: { values: string[]; numbered?: boolean }) {
  const { rowDirection } = useAppLocale();
  return <>{values.map((line, i) => <View key={i} style={{ flexDirection: rowDirection, gap: 8 }}>
    <AppText muted weight="700">{numbered ? `${i + 1}.` : '•'}</AppText><AppText selectable style={{ flex: 1 }}>{line}</AppText>
  </View>)}</>;
}

function Deck({ value }: { value: unknown }) {
  const cards = flashcards(value);
  const [index, setIndex] = useState(0);
  const [revealed, flip] = useState(false);
  const [list, setList] = useState(false);
  const { colors } = useAppTheme();
  const { rowDirection } = useAppLocale();
  const { t } = useTranslation();
  const [ratings, setRatings] = useState<Record<number, 'again' | 'unsure' | 'known'>>({});
  const [review, setReview] = useState<number[] | null>(null);
  const [complete, setComplete] = useState(false);
  const order = review ?? cards.map((_, i) => i);
  const position = order[index] ?? 0;
  const card = cards[position];
  const ar = useAppLocale().language === 'ar';
  function rate(rating: 'again' | 'unsure' | 'known') {
    setRatings(prev => ({...prev, [position]: rating}));
    flip(false);
    if (index === order.length - 1) setComplete(true);
    else setIndex(index + 1);
  }
  if (complete) {
    const retry = cards.flatMap((_, i) => ratings[i] !== 'known' ? [i] : []);
    return <ResourcePanel title={ar ? 'نتيجة المراجعة' : 'Review complete'}><AppText>{cards.length - retry.length} / {cards.length} · {ar?'أعرفها':'Known'}</AppText>
      {!!retry.length && <SecondaryButton label={ar?'مراجعة البطاقات المتبقية':'Practice remaining cards'} onPress={() => {setReview(retry);setIndex(0);setComplete(false);}} />}
      <SecondaryButton label={ar?'ابدأ من جديد':'Start a new round'} onPress={() => {setRatings({});setReview(null);setIndex(0);setComplete(false);}} /></ResourcePanel>;
  }
  if (!card) return <AppText muted>{t('study.showcase.empty')}</AppText>;
  const move = (i: number) => { flip(false); setIndex(i); };
  if (list) return <View style={{ gap: 12 }}>
    <SecondaryButton compact label={t('study.showcase.practiceCards')} onPress={() => { flip(false); setList(false); }} />
    {cards.map((pair, i) => <ResourcePanel key={i} title={pair.front}><AppText selectable>{pair.back}</AppText></ResourcePanel>)}
  </View>;
  return <View style={{ gap: 12 }}>
    <SecondaryButton compact label={t('study.showcase.reviewCards')} onPress={() => setList(true)} />
    <AppText variant="caption" weight="700">{t('study.showcase.cardCount', { n: index + 1, total: order.length })}</AppText>
    <Pressable accessibilityRole="button" accessibilityHint={t('study.showcase.flip')} onPress={() => flip(!revealed)} style={({ pressed }) => ({
      minHeight: 210, padding: 22, gap: 16, justifyContent: 'center', borderWidth: 1, borderColor: colors.accent,
      borderRadius: 22, backgroundColor: revealed ? colors.surface : colors.surfaceMuted, opacity: pressed ? 0.8 : 1,
    })}>
      <Ionicons name={revealed ? 'bulb-outline' : 'layers-outline'} color={colors.accent} size={24} />
      <AppText variant="caption" muted>{t(revealed ? 'study.materialFields.answer' : 'study.showcase.term')}</AppText>
      <AppText variant={revealed ? 'body' : 'subtitle'} weight={revealed ? '400' : '700'}>{revealed ? card.back : card.front}</AppText>
      <AppText variant="caption" muted>{t('study.showcase.flip')}</AppText>
    </Pressable>
    {revealed && <View style={{flexDirection:rowDirection,flexWrap:'wrap',gap:6}}>{(['again','unsure','known'] as const).map(r => <SecondaryButton compact key={r} label={({again:ar?'لا أعرف':"Don't know",unsure:ar?'لا أعرف بعد':'Not sure',known:ar?'أعرف':'Know'})[r]} onPress={() => rate(r)} />)}</View>}
    <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
      <SecondaryButton compact label={t('study.showcase.previous')} disabled={!index} onPress={() => move(index - 1)} />
      <SecondaryButton compact label={t('study.showcase.next')} disabled={index + 1 === order.length} onPress={() => move(index + 1)} />
    </View>
  </View>;
}

type ConceptAction = { onConcept?: (concept: string) => void };

function MapView({ value, onConcept }: { value: unknown } & ConceptAction) {
  const map = conceptMap(value);
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  if (!map.title && !map.branches.length && !map.next.length && !map.prerequisites.length) return <AppText muted>{t('study.showcase.empty')}</AppText>;
  const conceptButton = (concept: string, key = 0) => onConcept ? (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={t('study.showcase.conceptChat', { concept })}
      onPress={() => onConcept(concept)} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <AppText weight="600" style={{ color: colors.accent }}>{concept}</AppText>
    </Pressable>
  ) : <AppText selectable key={key}>{concept}</AppText>;
  return <View style={{ gap: 12 }}>
    {onConcept ? <AppText muted>{t('study.showcase.conceptHint')}</AppText> : null}
    {map.title ? <ResourcePanel tinted><Ionicons name="git-network-outline" color={colors.accent} size={24} /><AppText variant="caption" muted>{t('study.materialFields.central_concept')}</AppText>{conceptButton(map.title)}</ResourcePanel> : null}
    <View style={{ marginStart: 12, paddingStart: 15, borderStartWidth: 2, borderColor: colors.border, gap: 12 }}>
      {map.prerequisites.length ? <ResourcePanel title={t('study.prerequisites')}>{map.prerequisites.map(conceptButton)}</ResourcePanel> : null}
      {map.branches.map((branch, i) => <ResourcePanel key={i}>
        {conceptButton(branch.title)}
        {branch.examples.length ? <><AppText variant="caption" muted>{t('study.materialFields.examples')}</AppText>{branch.examples.map(conceptButton)}</> : null}
      </ResourcePanel>)}
      {map.next.length ? <ResourcePanel title={t('study.showcase.exploreNext')}>{map.next.map(conceptButton)}</ResourcePanel> : null}
    </View>
  </View>;
}

export function ListPanel({ title, values }: { title: string; values: unknown }) {
  const items = lines(values);
  return items.length ? <ResourcePanel title={title}><Points values={items} /></ResourcePanel> : null;
}

function SlideOutline({ value }: { value: unknown }) {
  const { t } = useTranslation();
  const [index, move] = useState(0);
  const { rowDirection } = useAppLocale();
  const slides = rows(value).filter(s => text(s.title) || lines(s.points).length);
  const slide = slides[index];
  if (!slide) return null;
  return <ResourcePanel title={t('study.showcase.outlinePage', { n: index + 1, total: slides.length })}>
    <AppText selectable weight="700">{text(slide.title)}</AppText><Points values={lines(slide.points)} />
    <View style={{ flexDirection: rowDirection, gap: 8, flexWrap: 'wrap' }}>
      <SecondaryButton compact label={t('study.showcase.previousSlide')} disabled={!index} onPress={() => move(index - 1)} />
      <SecondaryButton compact label={t('study.showcase.nextSlide')} disabled={index + 1 === slides.length} onPress={() => move(index + 1)} />
    </View>
  </ResourcePanel>;
}

export function ResourceShowcase({ item, onConcept }: { item: Material } & ConceptAction) {
  const { t } = useTranslation();
  const c = item.content;
  const empty = <AppText muted>{t('study.showcase.empty')}</AppText>;
  switch (item.kind) {
    case 'flashcards': return <Deck value={c.cards} />;
    case 'mind_map': return <MapView value={c.graph} onConcept={onConcept} />;
    case 'slides': return <SlideOutline value={c.outline} />;
    case 'notes': {
      const report = reportContent(c);
      if (Object.values(report).every(field => !field.length)) return empty;
      return <>
        {report.overview ? <ResourcePanel tinted title={t('study.materialFields.overview')}><AppText selectable>{report.overview}</AppText></ResourcePanel> : null}
        <ListPanel title={t('study.objectives')} values={report.objectives} />
        {report.sections.map((s, i) => <ResourcePanel key={i} title={s.title}>
          {s.explanation ? <AppText selectable>{s.explanation}</AppText> : null}
          {s.steps.length ? <><AppText variant="caption" muted>{t('study.materialFields.steps')}</AppText><Points numbered values={s.steps} /></> : null}
          {s.examples.length ? <><AppText variant="caption" muted>{t('study.materialFields.examples')}</AppText><Points values={s.examples} /></> : null}
        </ResourcePanel>)}
        {report.glossary.length ? <ResourcePanel title={t('study.showcase.glossary')}>{report.glossary.map((d, i) => <View key={i}>
          <AppText selectable weight="700">{d.term}</AppText><AppText selectable>{d.definition}</AppText>
        </View>)}</ResourcePanel> : null}
        <ListPanel title={t('study.showcase.commonMistakes')} values={report.mistakes} />
        {report.outcomes.length ? <ResourcePanel title={t('study.showcase.lessonOutcomes')}>{report.outcomes.map((lesson, i) => <View key={i} style={{ gap: 4 }}>
          <AppText selectable weight="700">{lesson.title}</AppText><AppText selectable>{lesson.outcome}</AppText>
          {lesson.assessment ? <AppText selectable muted>{t('study.assessment')}: {lesson.assessment}</AppText> : null}
        </View>)}</ResourcePanel> : null}
        {report.summary ? <ResourcePanel tinted title={t('study.materialFields.summary')}><AppText selectable>{report.summary}</AppText></ResourcePanel> : null}
      </>;
    }
    case 'project': return <ResourcePanel title={text(c.title)}><AppText selectable>{text(c.description)}</AppText><AppText weight="700">{t('study.showcase.deliverables')}</AppText><Points numbered values={lines(c.deliverables)} /></ResourcePanel>;
    case 'coding': return rows(c.exercises).length ? <>{rows(c.exercises).map((e, i) => <ResourcePanel key={i} title={text(e.title)}><Points numbered values={lines(e.steps)} /></ResourcePanel>)}</> : empty;
    case 'tutor': return <ResourcePanel tinted title={t('study.materialFields.answer')}><AppText selectable>{text(c.answer) || t('study.showcase.empty')}</AppText></ResourcePanel>;
    case 'attempt': return <ResourcePanel title={t('study.score')}><AppText variant="heading">{String(c.score ?? '–')} / {String(c.total_points ?? '–')}</AppText><Points values={rows(record(c.feedback).items).map(f => text(f.explanation)).filter(Boolean)} /></ResourcePanel>;
    case 'bookmark': return <ResourcePanel title={text(c.provider) || t('study.bookmark')}><AppText selectable>{text(c.description) || text(c.title)}</AppText></ResourcePanel>;
    default: return null;
  }
}
