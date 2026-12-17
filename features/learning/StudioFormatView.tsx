import React, { useEffect, useRef, useState } from 'react';
import { View, type TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { AppText, SecondaryButton } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { Material } from '@/services/learningApi';
import { lines, rows, text } from './resourceContent';
import { speechQueue } from './studioSpeech';

type Chapter = Record<string, unknown>;
const icons = { goal: 'flag-outline', explore: 'compass-outline', practice: 'build-outline', outcome: 'ribbon-outline' } as const;
const scenery: Record<string, string> = { discover: '📚', explore: '🔎', practice: '🧰', reflect: '💡' };

function AudioOverview({ chapters, language, direction }: { chapters: Chapter[]; language: string; direction: TextStyle }) {
  const { t } = useTranslation();
  const [active, setActive] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const session = useRef(0);
  const engine = useRef<typeof import('expo-speech') | null>(null);
  useEffect(() => () => {
    session.current++;
    void engine.current?.stop().catch(() => undefined);
  }, []);
  async function play(index: number) {
    const token = ++session.current;
    setFailed(false);
    setActive(index);
    function finish(error = false) {
      if (session.current !== token) return;
      engine.current = null;
      setFailed(error);
      setActive(null);
    }
    try {
      const speech = await import('expo-speech');
      if (token !== session.current) return;
      if (engine.current) await speech.stop();
      if (token !== session.current) return;
      engine.current = speech;
      const queue = speechQueue(chapters.map(c => lines(c.transcript)), index);
      function next(i: number) {
        if (token !== session.current) return;
        const part = queue[i];
        if (!part) return finish();
        setActive(part.chapter);
        try {
          speech.speak(part.text, { language: language === 'ar' ? 'ar-AE' : 'en-US', onDone: () => next(i + 1), onStopped: () => finish(), onError: () => finish(true) });
        } catch { finish(true); }
      }
      next(0);
    } catch { finish(true); }
  }
  function stop() {
    const token = ++session.current;
    void engine.current?.stop().catch(() => { if (session.current === token) setFailed(true); });
    engine.current = null;
    setActive(null);
  }
  return <View style={{ gap: 14 }}>
    <AppText muted>{t('study.studioMedia.speech')}</AppText>
    {failed && <AppText accessibilityLiveRegion="polite">{t('study.studioMedia.speechError')}</AppText>}
    {chapters.map((c, i) => <View key={i} style={{ gap: 8 }}>
      <AppText accessibilityRole="header" weight="700" style={direction}>{text(c.title)}</AppText>
      <SecondaryButton compact label={active === i ? t('study.studioMedia.stop') : t('study.studioMedia.play')} onPress={() => active === i ? stop() : void play(i)} />
      <AppText selectable style={direction}>{lines(c.transcript).join('\n\n')}</AppText>
    </View>)}
  </View>;
}

export function StudioFormatView({ item }: { item: Material }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const chapters = rows(item.content.chapters);
  const language = text(item.content.language);
  const rtl = language === 'ar';
  const direction: TextStyle = { writingDirection: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' };
  if (!chapters.length) return <AppText muted>{t('study.showcase.empty')}</AppText>;
  if (item.kind === 'audio_overview') return <AudioOverview chapters={chapters} language={language} direction={direction} />;
  return <View style={{ gap: 20 }}>{chapters.map((chapter, i) => <View key={i} style={{ gap: 10 }}>
    <AppText accessibilityRole="header" variant="subtitle" weight="700" style={direction}>{text(chapter.title)}</AppText>
    {item.kind === 'infographic' ? <>
      <AppText selectable style={direction}>{text(chapter.overview)}</AppText>
      {rows(chapter.stages).map((stage, index) => {
        const role = text(stage.role) as keyof typeof icons;
        return <View key={index} style={{ flexDirection: rtl ? 'row-reverse' : 'row', gap: 12 }}>
          <View style={{ alignItems: 'center', gap: 5 }}>
            <Ionicons name={icons[role]} color={colors.accent} size={28} />
            <View style={{ flex: 1, width: 3, backgroundColor: colors.border }} />
          </View>
          <View style={{ flex: 1, padding: 12, gap: 6, backgroundColor: colors.surfaceMuted, borderRadius: 12 }}>
            <AppText weight="700">{index + 1} · {t(`study.studioMedia.${role}`)}</AppText>
            {lines(stage.points).map((point, j) => <AppText key={j} selectable style={direction}>{point}</AppText>)}
          </View>
        </View>;
      })}
    </> : rows(chapter.panels).map((panel, j) => <View key={j} style={{ borderWidth: 2, borderColor: colors.textPrimary, backgroundColor: colors.surfaceMuted, borderRadius: 10, padding: 12, gap: 10 }}>
      <AppText variant="caption" weight="700">{t('study.studioMedia.panel')} {j + 1}</AppText>
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-around' }}>
        {['🧑‍🎓', scenery[text(panel.scene)], '🧑‍🏫'].map((glyph, k) => <AppText key={k} style={{ fontSize: 34, lineHeight: 46 }}>{glyph}</AppText>)}
      </View>
      {(['question', 'reply'] as const).map((key, k) => <View key={key} style={{ alignSelf: Boolean(k) !== rtl ? 'flex-end' : 'flex-start', maxWidth: '95%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 10 }}>
        <AppText variant="caption" muted weight="700">{t(k ? 'study.studioMedia.guide' : 'study.studioMedia.learner')}</AppText>
        <AppText selectable style={direction}>{text(panel[key])}</AppText>
      </View>)}
    </View>)}
  </View>)}</View>;
}
