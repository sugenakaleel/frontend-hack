import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export interface GamePauseOverlayProps {
  readonly title: string;
  readonly level: number;
  readonly soundEnabled: boolean;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onToggleSound: () => void;
  readonly onExit: () => void;
}

export function GamePauseOverlay({
  title,
  level,
  soundEnabled,
  onResume,
  onRestart,
  onToggleSound,
  onExit,
}: GamePauseOverlayProps): React.JSX.Element {
  const { isRTL } = useAppLocale();
  const c = (en: string, ar: string) => (isRTL ? ar : en);

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Ionicons name="pause" size={28} color="#14B8A6" />
        </View>
        <AppText variant="title" weight="700" style={styles.whiteCenter}>
          {c('Game Paused', 'اللعبة متوقفة')}
        </AppText>
        <AppText variant="bodySmall" style={styles.subCenter}>
          {`${title} · ${c(`Level ${level}`, `المستوى ${level}`)}`}
        </AppText>

        <View style={styles.actions}>
          <PrimaryButton
            label={c('Resume', 'استئناف')}
            icon="play-outline"
            onPress={onResume}
          />
          <SecondaryButton
            label={
              soundEnabled
                ? c('Haptics & Feedback: On', 'الاهتزاز والتنبيه: مفعّل')
                : c('Haptics & Feedback: Off', 'الاهتزاز والتنبيه: متوقف')
            }
            icon={soundEnabled ? 'volume-high-outline' : 'volume-mute-outline'}
            onPress={onToggleSound}
          />
          <SecondaryButton
            label={c('Restart Level', 'إعادة المستوى')}
            icon="refresh-outline"
            onPress={onRestart}
          />
          <SecondaryButton
            destructive
            label={c('Quit to Levels', 'الخروج للمستويات')}
            icon="exit-outline"
            onPress={onExit}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 18, 28, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 30,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#13222F',
    borderRadius: masariRadii.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    padding: 22,
    gap: 12,
    alignItems: 'center',
    ...masariShadows.card,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(20, 184, 166, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(20, 184, 166, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  whiteCenter: {
    color: masariColors.white,
    textAlign: 'center',
  },
  subCenter: {
    color: '#94A3B8',
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: 8,
    marginTop: 6,
  },
});
