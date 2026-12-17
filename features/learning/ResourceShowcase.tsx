import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { AppText, SecondaryButton } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useAppLocale } from '@/hooks/useAppLocale';
import type { Material } from '@/services/learningApi';
import { conceptMap, flashcards, lines, record, rows, text } from './resourceContent';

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
  const { colors } = useAppTheme();
  const { rowDirection } = useAppLocale();
  const { t } = useTranslation();
  const card = cards[index];
  if (!card) return <AppText muted>{t('study.showcase.empty')}</AppText>;
  const move = (i: number) => { flip(false); setIndex(i); };
  return <View style={{ gap: 12 }}>
    <AppText variant="caption" weight="700">{t('study.showcase.cardCount', { n: index + 1, total: cards.length })}</AppText>
    <Pressable accessibilityRole="button" accessibilityHint={t('study.showcase.flip')} onPress={() => flip(!revealed)} style={({ pressed }) => ({
      minHeight: 210, padding: 22, gap: 16, justifyContent: 'center', borderWidth: 1, borderColor: colors.accent,
      borderRadius: 22, backgroundColor: revealed ? colors.surface : colors.surfaceMuted, opacity: pressed ? 0.8 : 1,
    })}>
      <Ionicons name={revealed ? 'bulb-outline' : 'layers-outline'} color={colors.accent} size={24} />
      <AppText variant="caption" muted>{t(revealed ? 'study.materialFields.answer' : 'study.showcase.term')}</AppText>
      <AppText variant={revealed ? 'body' : 'subtitle'} weight={revealed ? '400' : '700'}>{revealed ? card.back : card.front}</AppText>
      <AppText variant="caption" muted>{t('study.showcase.flip')}</AppText>
    </Pressable>
    <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
      <SecondaryButton compact label={t('study.showcase.previous')} disabled={!index} onPress={() => move(index - 1)} />
      <SecondaryButton compact label={t('study.showcase.next')} disabled={index + 1 === cards.length} onPress={() => move(index + 1)} />
    </View>
  </View>;
}

type ConceptAction = { onConcept?: (concept: string) => void };

function MapView({ value, onConcept }: { value: unknown } & ConceptAction) {
  const map = conceptMap(value);
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  if (!map.title && !map.branches.length && !map.next.length && !map.prerequisites.length) return <AppText muted>{t('study.showcase.empty')}</AppText>;
  const conceptButton = (concept: string, key: number = 0) => <SecondaryButton key={key} compact icon="chatbubble-outline" label={concept}
    accessibilityLabel={t('study.showcase.conceptChat', { concept })} disabled={!onConcept} onPress={() => onConcept?.(concept)} />;
  return <View style={{ gap: 12 }}>
    <AppText muted>{t('study.showcase.conceptHint')}</AppText>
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

export function ResourceShowcase({ item, onConcept }: { item: Material } & ConceptAction) {
  const { t } = useTranslation();
  const c = item.content;
  const empty = <AppText muted>{t('study.showcase.empty')}</AppText>;
  switch (item.kind) {
    case 'flashcards': return <Deck value={c.cards} />;
    case 'mind_map': return <MapView value={c.graph} onConcept={onConcept} />;
    case 'notes': return <>
      {text(c.overview) ? <ResourcePanel tinted title={t('study.materialFields.overview')}><AppText selectable>{text(c.overview)}</AppText></ResourcePanel> : null}
      {rows(c.sections).map((s, i) => <ResourcePanel key={i} title={text(s.title)}><AppText selectable>{text(s.explanation)}</AppText>
        {lines(s.examples).length ? <><AppText variant="caption" muted>{t('study.materialFields.examples')}</AppText><Points values={lines(s.examples)} /></> : null}
      </ResourcePanel>)}
      {text(c.summary) ? <ResourcePanel tinted title={t('study.materialFields.summary')}><AppText selectable>{text(c.summary)}</AppText></ResourcePanel> : null}
    </>;
    case 'project': return <ResourcePanel title={text(c.title)}><AppText selectable>{text(c.description)}</AppText><AppText weight="700">{t('study.showcase.deliverables')}</AppText><Points numbered values={lines(c.deliverables)} /></ResourcePanel>;
    case 'coding': return rows(c.exercises).length ? <>{rows(c.exercises).map((e, i) => <ResourcePanel key={i} title={text(e.title)}><Points numbered values={lines(e.steps)} /></ResourcePanel>)}</> : empty;
    case 'tutor': return <ResourcePanel tinted title={t('study.materialFields.answer')}><AppText selectable>{text(c.answer) || t('study.showcase.empty')}</AppText></ResourcePanel>;
    case 'attempt': return <ResourcePanel title={t('study.score')}><AppText variant="heading">{String(c.score ?? '–')} / {String(c.total_points ?? '–')}</AppText><Points values={rows(record(c.feedback).items).map(f => text(f.explanation)).filter(Boolean)} /></ResourcePanel>;
    case 'bookmark': return <ResourcePanel title={text(c.provider) || t('study.bookmark')}><AppText selectable>{text(c.description) || text(c.title)}</AppText></ResourcePanel>;
    default: return null;
  }
}
