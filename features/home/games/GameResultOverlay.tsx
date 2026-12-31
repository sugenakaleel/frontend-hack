import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { AppText, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import { MAX_GAME_LEVEL } from '../careerActivities';

export interface GameResultOverlayProps {
  readonly won: boolean;
  readonly level: number;
  readonly score: number;
  readonly coinsEarned: number;
  readonly xpEarned: number;
  readonly newlyUnlockedLevel: number | null;
  readonly canPlayNext: boolean;
  readonly onNextLevel: () => void;
  readonly onReplay: () => void;
  readonly onExit: () => void;
}

export function GameResultOverlay({
  won,
  level,
  score,
  coinsEarned,
  xpEarned,
  newlyUnlockedLevel,
  canPlayNext,
  onNextLevel,
  onReplay,
  onExit,
}: GameResultOverlayProps): React.JSX.Element {
  const { isRTL } = useAppLocale();
  const c = (en: string, ar: string) => (isRTL ? ar : en);
  const [scaleAnim] = useState(() => new Animated.Value(0.9));

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 6,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim]);

  const stars = !won ? 0 : score >= 450 ? 3 : score >= 280 ? 2 : 1;

  return (
    <View style={styles.backdrop}>
      <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: won
                ? 'rgba(20, 184, 166, 0.18)'
                : 'rgba(245, 158, 11, 0.18)',
              borderColor: won
                ? 'rgba(20, 184, 166, 0.45)'
                : 'rgba(245, 158, 11, 0.45)',
            },
          ]}>
          <Ionicons
            name={won ? 'trophy' : 'refresh-circle'}
            size={34}
            color={won ? '#2DD4BF' : '#FBBF24'}
          />
        </View>

        {won ? (
          <View style={styles.starsRow}>
            {[1, 2, 3].map((idx) => (
              <Ionicons
                key={idx}
                name={idx <= stars ? 'star' : 'star-outline'}
                size={22}
                color={idx <= stars ? '#FBBF24' : '#475569'}
              />
            ))}
          </View>
        ) : null}

        <AppText variant="title" weight="700" style={styles.titleText}>
          {won
            ? c(`Level ${level} Cleared`, `تم اجتياز المستوى ${level}`)
            : c(`Level ${level} Failed`, `لم يكتمل المستوى ${level}`)}
        </AppText>

        <AppText variant="bodySmall" style={styles.subText}>
          {won
            ? c(
                'Performance rewards have been credited to your Masari wallet.',
                'تمت إضافة مكافآت الأداء إلى رصيدك في مساري.',
              )
            : c(
                'Adjust your strategy and try again or return to the level map.',
                'عدّل استراتيجيتك وأعد المحاولة أو عد إلى خريطة المستويات.',
              )}
        </AppText>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <AppText variant="caption" style={styles.statLabel}>
              {c('Score', 'النقاط')}
            </AppText>
            <AppText variant="subtitle" weight="700" style={styles.statValWhite}>
              {score}
            </AppText>
          </View>
          <View style={styles.statBox}>
            <AppText variant="caption" style={styles.statLabel}>
              {c('Coins', 'العملات')}
            </AppText>
            <AppText variant="subtitle" weight="700" style={{ color: '#FBBF24' }}>
              +{coinsEarned}
            </AppText>
          </View>
          <View style={styles.statBox}>
            <AppText variant="caption" style={styles.statLabel}>
              {c('XP', 'الخبرة')}
            </AppText>
            <AppText variant="subtitle" weight="700" style={{ color: '#A78BFA' }}>
              +{xpEarned}
            </AppText>
          </View>
        </View>

        {won && newlyUnlockedLevel && level < MAX_GAME_LEVEL ? (
          <View style={styles.unlockBanner}>
            <Ionicons name="lock-open-outline" size={16} color="#2DD4BF" />
            <AppText variant="bodySmall" weight="600" style={{ color: '#2DD4BF' }}>
              {c(
                `Level ${newlyUnlockedLevel} unlocked`,
                `تم فتح المستوى ${newlyUnlockedLevel}`,
              )}
            </AppText>
          </View>
        ) : null}

        <View style={styles.actions}>
          {won && level < MAX_GAME_LEVEL && canPlayNext ? (
            <PrimaryButton
              label={c(
                `Play Level ${level + 1} (1 Energy)`,
                `العب المستوى ${level + 1} (1 طاقة)`,
              )}
              icon="arrow-forward-circle-outline"
              onPress={onNextLevel}
            />
          ) : null}
          <SecondaryButton
            label={c('Replay Level (1 Energy)', 'إعادة المستوى (1 طاقة)')}
            icon="refresh-outline"
            disabled={!canPlayNext}
            onPress={onReplay}
          />
          <SecondaryButton
            label={c('Back to Levels', 'العودة للمستويات')}
            icon="grid-outline"
            onPress={onExit}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 18, 28, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 40,
  },
  card: {
    width: '100%',
    maxWidth: 380,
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
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  titleText: {
    color: masariColors.white,
    textAlign: 'center',
  },
  subText: {
    color: '#94A3B8',
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: masariRadii.md,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  statLabel: {
    color: '#94A3B8',
  },
  statValWhite: {
    color: masariColors.white,
  },
  unlockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(20, 184, 166, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(20, 184, 166, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: masariRadii.pill,
  },
  actions: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
});
