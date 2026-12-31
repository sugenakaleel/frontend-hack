import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  EmptyState,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  SectionHeader,
  StatCard,
  StatusBadge,
  TouchTarget,
} from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import {
  canStartGameSession,
  computeAchievementBadges,
  computeLevelReward,
  localDateKey,
  MAX_GAME_LEVEL,
  PLAY_ENERGY_CONFIG,
  type Action,
  type ActivityState,
  type GameId,
} from './careerActivities';
import { BubblePopGame } from './games/BubblePopGame';
import { ConnectQuestGame } from './games/ConnectQuestGame';
import { DashRunnerGame } from './games/DashRunnerGame';
import { GameResultOverlay } from './games/GameResultOverlay';
import { GAME_META } from './games/gameLevels';

export interface RewardsGameZoneViewProps {
  readonly state: ActivityState;
  readonly locked: boolean;
  readonly onDispatch: (action: Action) => void;
}

interface ActiveSession {
  readonly gameId: GameId;
  readonly level: number;
  readonly runKey: number;
  readonly result?: {
    readonly won: boolean;
    readonly score: number;
    readonly coinsEarned: number;
    readonly xpEarned: number;
    readonly newlyUnlockedLevel: number | null;
  };
}

export function RewardsGameZoneView({
  state,
  locked,
  onDispatch,
}: RewardsGameZoneViewProps): React.JSX.Element {
  const { isRTL, rowDirection } = useAppLocale();
  const router = useRouter();
  const c = (en: string, ar: string) => (isRTL ? ar : en);

  const [detailGameId, setDetailGameId] = useState<GameId | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const todayKey = localDateKey();
  const dailyPlayed = state.dailyPlay.date === todayKey ? state.dailyPlay.count : 0;
  const remainingDaily = Math.max(0, PLAY_ENERGY_CONFIG.dailyGameLimit - dailyPlayed);
  const badges = useMemo(() => computeAchievementBadges(state), [state]);
  const earnedBadgeCount = badges.filter((b) => b.earned).length;

  const startGame = (gameId: GameId, level: number) => {
    const check = canStartGameSession(state, gameId, level, todayKey);
    if (!check.allowed) {
      if (check.reason === 'no_energy') {
        setFeedbackNotice(
          c(
            'You need 1 Play Energy to start. Complete a small task, lab scenario, or lesson to earn energy!',
            'تحتاج إلى 1 طاقة لعب للبدء. أكمل مهمة صغيرة أو درساً أو نشاطاً لكسب الطاقة!',
          ),
        );
      } else if (check.reason === 'daily_limit') {
        setFeedbackNotice(
          c(
            'Daily healthy play limit reached for today. Come back tomorrow!',
            'وصلت للحد اليومي الصحي للعب. عد غداً!',
          ),
        );
      }
      return;
    }
    setFeedbackNotice(null);
    onDispatch({
      type: 'spendEnergy',
      gameId,
      level,
      todayKey,
    });
    setActiveSession({
      gameId,
      level,
      runKey: Date.now(),
    });
  };

  const handleGameFinish = (
    gameId: GameId,
    level: number,
    res: { won: boolean; score: number; bonusCoins: number },
  ) => {
    if (res.won) {
      const prog = state.games[gameId];
      const firstTime = !prog.completedLevels.includes(level);
      const reward = computeLevelReward(level, res.bonusCoins);
      const coinsEarned = firstTime ? reward.coins : Math.max(10, Math.round(reward.coins * 0.4));
      const xpEarned = firstTime ? reward.xp : Math.max(15, Math.round(reward.xp * 0.4));
      const newlyUnlockedLevel =
        level === prog.unlockedLevel && prog.unlockedLevel < MAX_GAME_LEVEL
          ? prog.unlockedLevel + 1
          : null;

      onDispatch({
        type: 'completeGameLevel',
        gameId,
        level,
        score: res.score,
        bonusCoins: res.bonusCoins,
      });

      setActiveSession((prev) =>
        prev
          ? {
              ...prev,
              result: {
                won: true,
                score: res.score,
                coinsEarned,
                xpEarned,
                newlyUnlockedLevel,
              },
            }
          : null,
      );
    } else {
      setActiveSession((prev) =>
        prev
          ? {
              ...prev,
              result: {
                won: false,
                score: res.score,
                coinsEarned: 0,
                xpEarned: 0,
                newlyUnlockedLevel: null,
              },
            }
          : null,
      );
    }
  };

  const renderGameCard = (gameId: GameId) => {
    const meta = GAME_META[gameId];
    const prog = state.games[gameId];
    const cleared = prog.completedLevels.length;
    const progress = cleared / MAX_GAME_LEVEL;

    return (
      <View key={gameId} style={styles.gameCard}>
        <LinearGradient
          colors={meta.gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.gameBanner, { flexDirection: rowDirection }]}>
          <View style={styles.gameIconBox}>
            <Ionicons
              name={meta.icon as keyof typeof Ionicons.glyphMap}
              size={26}
              color="#FFFFFF"
            />
          </View>
          <View style={styles.flexOne}>
            <View style={[styles.titleLine, { flexDirection: rowDirection }]}>
              <AppText variant="subtitle" weight="700" style={{ color: '#FFFFFF' }}>
                {c(meta.titleEn, meta.titleAr)}
              </AppText>
              <StatusBadge
                label={c(`Lv ${prog.unlockedLevel}/30`, `م ${prog.unlockedLevel}/30`)}
                tone="primary"
              />
            </View>
            <AppText variant="caption" style={{ color: 'rgba(255,255,255,0.82)' }}>
              {c(meta.mechanicTagEn, meta.mechanicTagAr)}
            </AppText>
          </View>
        </LinearGradient>

        <View style={styles.gameCardBody}>
          <AppText variant="bodySmall" muted>
            {c(meta.subtitleEn, meta.subtitleAr)}
          </AppText>

          <ProgressBar value={progress * 100} tone="primary" />

          <View style={[styles.gameCardFooter, { flexDirection: rowDirection }]}>
            <View style={[styles.costPill, { flexDirection: rowDirection }]}>
              <Ionicons name="flash" size={14} color="#B45309" />
              <AppText variant="caption" weight="700" style={{ color: '#B45309' }}>
                {c(
                  `${PLAY_ENERGY_CONFIG.gameEntryCost} Energy / Play`,
                  `${PLAY_ENERGY_CONFIG.gameEntryCost} طاقة / جولة`,
                )}
              </AppText>
            </View>
            <PrimaryButton
              compact
              label={c('Open Game', 'افتح اللعبة')}
              icon="play-outline"
              onPress={() => {
                setFeedbackNotice(null);
                setDetailGameId(gameId);
              }}
            />
          </View>
        </View>
      </View>
    );
  };

  const detailMeta = detailGameId ? GAME_META[detailGameId] : null;
  const detailProgress = detailGameId ? state.games[detailGameId] : null;

  return (
    <View style={styles.root}>
      {/* Hero Wallet Banner */}
      <LinearGradient
        colors={[masariColors.primary, masariColors.primaryDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}>
        <View style={[styles.heroTopRow, { flexDirection: rowDirection }]}>
          <View style={styles.flexOne}>
            <AppText variant="caption" style={styles.heroKicker}>
              {c('MASARI GAME ZONE', 'ساحة ألعاب مساري')}
            </AppText>
            <AppText variant="title" weight="700" style={styles.heroTitle}>
              {c('Play, Earn Coins & Upgrade Your Office', 'العب واكسب العملات وطوّر مكتبك')}
            </AppText>
          </View>
          <View style={styles.energyBadge}>
            <Ionicons name="flash" size={18} color="#FDE047" />
            <AppText variant="subtitle" weight="700" style={{ color: '#FFFFFF' }}>
              {state.playEnergy}
            </AppText>
          </View>
        </View>

        <View style={[styles.heroMetaRow, { flexDirection: rowDirection }]}>
          <View style={styles.heroChip}>
            <Ionicons name="cash-outline" size={14} color="#FDE047" />
            <AppText variant="caption" weight="600" style={{ color: '#FFFFFF' }}>
              {c(`${state.coins} Coins`, `${state.coins} عملة`)}
            </AppText>
          </View>
          <View style={styles.heroChip}>
            <Ionicons name="star-outline" size={14} color="#E1F1EC" />
            <AppText variant="caption" weight="600" style={{ color: '#FFFFFF' }}>
              {c(`${state.xp} XP`, `${state.xp} خبرة`)}
            </AppText>
          </View>
          <View style={styles.heroChip}>
            <Ionicons name="time-outline" size={14} color="#E1F1EC" />
            <AppText variant="caption" weight="600" style={{ color: '#FFFFFF' }}>
              {c(
                `${remainingDaily}/${PLAY_ENERGY_CONFIG.dailyGameLimit} plays left today`,
                `${remainingDaily}/${PLAY_ENERGY_CONFIG.dailyGameLimit} جولة اليوم`,
              )}
            </AppText>
          </View>
        </View>
      </LinearGradient>

      {/* Wallet Stats */}
      <View style={[styles.statsGrid, { flexDirection: rowDirection }]}>
        <View style={styles.flexOne}>
          <StatCard
            label={c('Play Energy', 'طاقة اللعب')}
            value={String(state.playEnergy)}
            icon="flash-outline"
            tone="primary"
          />
        </View>
        <View style={styles.flexOne}>
          <StatCard
            label={c('Masari Coins', 'عملات مساري')}
            value={String(state.coins)}
            icon="cash-outline"
            tone="violet"
          />
        </View>
        <View style={styles.flexOne}>
          <StatCard
            label={c('Badges', 'الشارات')}
            value={`${earnedBadgeCount}/${badges.length}`}
            icon="trophy-outline"
            tone="primary"
          />
        </View>
      </View>

      {/* Earn Play Energy Strip */}
      <View style={styles.earnBox}>
        <SectionHeader title={c('Earn Play Energy', 'اكسب طاقة اللعب')} />
        <AppText variant="bodySmall" muted>
          {c(
            'Complete any small activity to unlock game sessions.',
            'أكمل أي نشاط بسيط لفتح جلسات اللعب.',
          )}
        </AppText>
        <View style={styles.earnChipsRow}>
          <SecondaryButton
            compact
            icon="desktop-outline"
            label={c('Virtual Task (+1⚡)', 'مهمة افتراضية (+1⚡)')}
            onPress={() => router.push('/(app)/virtual-workspace')}
          />
          <SecondaryButton
            compact
            icon="briefcase-outline"
            label={c('Workplace Lab (+1⚡)', 'مختبر العمل (+1⚡)')}
            onPress={() => router.push('/(app)/workplace-lab')}
          />
          <SecondaryButton
            compact
            icon="game-controller-outline"
            label={c('Career Play (+2⚡)', 'تحديات المسار (+2⚡)')}
            onPress={() => router.push('/(app)/career-play')}
          />
          <SecondaryButton
            compact
            icon="mic-outline"
            label={c('Mock Interview (+3⚡)', 'مقابلة تجريبية (+3⚡)')}
            onPress={() => router.push('/(app)/interviews')}
          />
        </View>
      </View>

      {feedbackNotice ? (
        <View style={styles.noticeBanner}>
          <Ionicons name="information-circle-outline" size={18} color={masariColors.warning} />
          <AppText variant="bodySmall" style={{ flex: 1, color: masariColors.textPrimary }}>
            {feedbackNotice}
          </AppText>
        </View>
      ) : null}

      {/* 3 Games */}
      <SectionHeader
        title={c('Casual Games (30 Levels Each)', 'الألعاب الترفيهية (30 مستوى لكل لعبة)')}
      />
      <AppText variant="bodySmall" muted>
        {c(
          'Spend 1 Play Energy per level to earn XP, Masari coins, and badges.',
          'أنفق 1 طاقة لعب لكل مستوى لكسب الخبرة والعملات والشارات.',
        )}
      </AppText>
      <View style={styles.gamesList}>
        {renderGameCard('bubblePop')}
        {renderGameCard('connectQuest')}
        {renderGameCard('dashRunner')}
      </View>

      {/* Office CTA */}
      <View style={styles.officeCtaCard}>
        <View style={[styles.officeCtaRow, { flexDirection: rowDirection }]}>
          <View style={styles.flexOne}>
            <AppText variant="subtitle" weight="700">
              {c('Customize Your Virtual Workplace', 'خصّص مساحة عملك الافتراضية')}
            </AppText>
            <AppText variant="bodySmall" muted>
              {c(
                'Spend your earned Masari coins on desks, monitors, themes, and office decor.',
                'استخدم عملات مساري لفتح المكاتب والشاشات والسمات والديكور.',
              )}
            </AppText>
          </View>
          <PrimaryButton
            compact
            label={c('My Office', 'مكتبي')}
            icon="desktop-outline"
            onPress={() => router.push('/(app)/virtual-workspace')}
          />
        </View>
      </View>

      {/* Badges */}
      <SectionHeader title={c('Achievements & Badges', 'الإنجازات والشارات')} />
      <AppText variant="bodySmall" muted>
        {c(
          'Earned from both learning practice and Game Zone milestones.',
          'تُكتسب من التدريب العملي وإنجازات ساحة الألعاب.',
        )}
      </AppText>
      <View style={styles.badgesGrid}>
        {badges.map((badge) => (
          <View
            key={badge.id}
            style={[
              styles.badgeCard,
              badge.earned ? styles.badgeCardEarned : null,
            ]}>
            <View style={[styles.badgeTop, { flexDirection: rowDirection }]}>
              <Ionicons
                name={badge.icon as keyof typeof Ionicons.glyphMap}
                size={20}
                color={badge.earned ? masariColors.primary : masariColors.textSecondary}
              />
              <StatusBadge
                label={badge.earned ? c('Earned', 'مكتسبة') : c('Locked', 'مقفلة')}
                tone={badge.earned ? 'success' : 'neutral'}
              />
            </View>
            <AppText variant="bodySmall" weight="700">
              {c(badge.titleEn, badge.titleAr)}
            </AppText>
            <AppText variant="caption" muted>
              {c(badge.descriptionEn, badge.descriptionAr)}
            </AppText>
          </View>
        ))}
      </View>

      {/* Activity Reward History */}
      <SectionHeader title={c('Reward Activity History', 'سجل نشاط المكافآت')} />
      <AppText variant="bodySmall" muted>
        {c(
          'Recent Play Energy, coin, and XP transactions on this device.',
          'آخر حركات الطاقة والعملات والخبرة على هذا الجهاز.',
        )}
      </AppText>
      {state.rewardHistory.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title={c('No activity yet', 'لا يوجد نشاط بعد')}
          description={c(
            'Complete a Virtual Workplace task, Workplace Lab scenario, or lesson to earn your first Play Energy.',
            'أكمل مهمة في مساحة العمل أو موقفاً تدريبياً أو درساً لكسب أول طاقة لعب.',
          )}
        />
      ) : (
        <View style={styles.historyList}>
          {state.rewardHistory.slice(0, 10).map((tx) => (
            <View key={tx.id} style={[styles.historyRow, { flexDirection: rowDirection }]}>
              <View style={styles.flexOne}>
                <AppText variant="bodySmall" weight="600">
                  {c(tx.titleEn, tx.titleAr)}
                </AppText>
                <AppText variant="caption" muted>
                  {new Date(tx.createdAt).toLocaleDateString()}
                </AppText>
              </View>
              <View style={[styles.txDeltas, { flexDirection: rowDirection }]}>
                {tx.energyDelta !== 0 ? (
                  <StatusBadge
                    label={`${tx.energyDelta > 0 ? '+' : ''}${tx.energyDelta}⚡`}
                    tone={tx.energyDelta > 0 ? 'success' : 'warning'}
                  />
                ) : null}
                {tx.coinsDelta !== 0 ? (
                  <StatusBadge
                    label={`${tx.coinsDelta > 0 ? '+' : ''}${tx.coinsDelta}🪙`}
                    tone={tx.coinsDelta > 0 ? 'primary' : 'neutral'}
                  />
                ) : null}
                {tx.xpDelta > 0 ? (
                  <StatusBadge label={`+${tx.xpDelta} XP`} tone="violet" />
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Game Detail & 30-Level Map Modal */}
      <Modal
        visible={detailGameId !== null && activeSession === null}
        animationType="slide"
        onRequestClose={() => setDetailGameId(null)}>
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          {detailMeta && detailProgress && detailGameId ? (
            <View style={styles.modalBody}>
              <View style={[styles.modalHeader, { flexDirection: rowDirection }]}>
                <TouchTarget
                  onPress={() => setDetailGameId(null)}
                  accessibilityLabel={c('Back', 'رجوع')}
                  style={styles.closeBtn}>
                  <Ionicons
                    name={isRTL ? 'arrow-forward' : 'arrow-back'}
                    size={20}
                    color={masariColors.textPrimary}
                  />
                </TouchTarget>
                <View style={styles.flexOne}>
                  <AppText variant="subtitle" weight="700">
                    {c(detailMeta.titleEn, detailMeta.titleAr)}
                  </AppText>
                  <AppText variant="caption" muted>
                    {c(
                      `${detailProgress.completedLevels.length}/30 completed · Energy: ${state.playEnergy}`,
                      `${detailProgress.completedLevels.length}/30 مكتمل · الطاقة: ${state.playEnergy}`,
                    )}
                  </AppText>
                </View>
                <TouchTarget
                  onPress={() => onDispatch({ type: 'toggleSound' })}
                  accessibilityLabel={c('Sound toggle', 'تبديل الصوت')}
                  style={styles.closeBtn}>
                  <Ionicons
                    name={state.soundEnabled ? 'volume-high-outline' : 'volume-mute-outline'}
                    size={20}
                    color={detailMeta.accentColor}
                  />
                </TouchTarget>
              </View>

              <ScrollView contentContainerStyle={styles.levelScroll}>
                <View style={[styles.howToCard, { backgroundColor: detailMeta.softColor }]}>
                  <AppText variant="bodySmall" weight="700" style={{ color: detailMeta.accentColor }}>
                    {c('How to Play', 'طريقة اللعب')}
                  </AppText>
                  <AppText variant="bodySmall">
                    {c(detailMeta.howToPlayEn, detailMeta.howToPlayAr)}
                  </AppText>
                  <AppText variant="caption" muted>
                    {c(
                      `Entry cost: ${PLAY_ENERGY_CONFIG.gameEntryCost} Play Energy · Daily remaining: ${remainingDaily}/${PLAY_ENERGY_CONFIG.dailyGameLimit}`,
                      `التكلفة: ${PLAY_ENERGY_CONFIG.gameEntryCost} طاقة لعب · المتبقي اليوم: ${remainingDaily}/${PLAY_ENERGY_CONFIG.dailyGameLimit}`,
                    )}
                  </AppText>
                </View>

                {feedbackNotice ? (
                  <View style={styles.noticeBanner}>
                    <Ionicons name="warning-outline" size={18} color={masariColors.warning} />
                    <AppText variant="bodySmall" style={{ flex: 1 }}>
                      {feedbackNotice}
                    </AppText>
                  </View>
                ) : null}

                <PrimaryButton
                  disabled={locked}
                  label={c(
                    `Play Level ${detailProgress.unlockedLevel} (${PLAY_ENERGY_CONFIG.gameEntryCost} Energy)`,
                    `العب المستوى ${detailProgress.unlockedLevel} (${PLAY_ENERGY_CONFIG.gameEntryCost} طاقة)`,
                  )}
                  icon="play"
                  onPress={() => startGame(detailGameId, detailProgress.unlockedLevel)}
                />

                <AppText variant="subtitle" weight="700" style={{ marginTop: 6 }}>
                  {c('Select Level (1–30)', 'اختر المستوى (1–30)')}
                </AppText>

                <View style={styles.levelGrid}>
                  {Array.from({ length: MAX_GAME_LEVEL }, (_, idx) => {
                    const lvl = idx + 1;
                    const completed = detailProgress.completedLevels.includes(lvl);
                    const unlocked = lvl <= detailProgress.unlockedLevel;
                    return (
                      <Pressable
                        key={lvl}
                        disabled={!unlocked || locked}
                        onPress={() => startGame(detailGameId, lvl)}
                        style={[
                          styles.levelTile,
                          completed && styles.levelTileCompleted,
                          unlocked && !completed && styles.levelTileAvailable,
                          !unlocked && styles.levelTileLocked,
                        ]}>
                        <AppText
                          variant="bodySmall"
                          weight="700"
                          style={{
                            color: completed
                              ? masariColors.white
                              : unlocked
                                ? masariColors.primary
                                : masariColors.textSecondary,
                          }}>
                          {lvl}
                        </AppText>
                        <Ionicons
                          name={
                            completed
                              ? 'checkmark-circle'
                              : unlocked
                                ? 'play-circle-outline'
                                : 'lock-closed-outline'
                          }
                          size={14}
                          color={
                            completed
                              ? masariColors.white
                              : unlocked
                                ? masariColors.primary
                                : masariColors.textSecondary
                          }
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>

      {/* Active Gameplay Modal */}
      <Modal
        visible={activeSession !== null}
        animationType="fade"
        onRequestClose={() => setActiveSession(null)}>
        <SafeAreaView style={styles.modalSafe} edges={['top', 'bottom']}>
          {activeSession ? (
            <View style={styles.flexOne}>
              {activeSession.gameId === 'bubblePop' ? (
                <BubblePopGame
                  key={activeSession.runKey}
                  level={activeSession.level}
                  soundEnabled={state.soundEnabled}
                  onToggleSound={() => onDispatch({ type: 'toggleSound' })}
                  onRestart={() => startGame('bubblePop', activeSession.level)}
                  onFinish={(res) =>
                    handleGameFinish('bubblePop', activeSession.level, res)
                  }
                  onExit={() => setActiveSession(null)}
                />
              ) : null}
              {activeSession.gameId === 'connectQuest' ? (
                <ConnectQuestGame
                  key={activeSession.runKey}
                  level={activeSession.level}
                  soundEnabled={state.soundEnabled}
                  onToggleSound={() => onDispatch({ type: 'toggleSound' })}
                  onRestart={() => startGame('connectQuest', activeSession.level)}
                  onFinish={(res) =>
                    handleGameFinish('connectQuest', activeSession.level, res)
                  }
                  onExit={() => setActiveSession(null)}
                />
              ) : null}
              {activeSession.gameId === 'dashRunner' ? (
                <DashRunnerGame
                  key={activeSession.runKey}
                  stage={activeSession.level}
                  soundEnabled={state.soundEnabled}
                  onToggleSound={() => onDispatch({ type: 'toggleSound' })}
                  onRestart={() => startGame('dashRunner', activeSession.level)}
                  onFinish={(res) =>
                    handleGameFinish('dashRunner', activeSession.level, res)
                  }
                  onExit={() => setActiveSession(null)}
                />
              ) : null}

              {activeSession.result ? (
                <GameResultOverlay
                  won={activeSession.result.won}
                  level={activeSession.level}
                  score={activeSession.result.score}
                  coinsEarned={activeSession.result.coinsEarned}
                  xpEarned={activeSession.result.xpEarned}
                  newlyUnlockedLevel={activeSession.result.newlyUnlockedLevel}
                  canPlayNext={
                    state.playEnergy >= PLAY_ENERGY_CONFIG.gameEntryCost &&
                    remainingDaily > 0
                  }
                  onNextLevel={() =>
                    startGame(activeSession.gameId, activeSession.level + 1)
                  }
                  onReplay={() =>
                    startGame(activeSession.gameId, activeSession.level)
                  }
                  onExit={() => setActiveSession(null)}
                />
              ) : null}
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
  },
  flexOne: {
    flex: 1,
  },
  heroCard: {
    borderRadius: masariRadii.xl,
    padding: 18,
    gap: 14,
    ...masariShadows.card,
  },
  heroTopRow: {
    alignItems: 'center',
    gap: 12,
  },
  heroKicker: {
    color: '#A7F3D0',
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  heroTitle: {
    color: '#FFFFFF',
    marginTop: 2,
  },
  energyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: masariRadii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  heroMetaRow: {
    flexWrap: 'wrap',
    gap: 8,
  },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: masariRadii.pill,
  },
  statsGrid: {
    gap: 10,
  },
  earnBox: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 14,
    gap: 10,
  },
  earnChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: masariColors.warningBg,
    borderWidth: 1,
    borderColor: masariColors.warningBorder,
    borderRadius: masariRadii.md,
    padding: 12,
  },
  gamesList: {
    gap: 12,
  },
  gameCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    overflow: 'hidden',
    ...masariShadows.card,
  },
  gameBanner: {
    padding: 14,
    gap: 12,
    alignItems: 'center',
  },
  gameCardBody: {
    padding: 14,
    gap: 10,
  },
  gameIconBox: {
    width: 48,
    height: 48,
    borderRadius: masariRadii.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  gameCardFooter: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  costPill: {
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: masariRadii.pill,
  },
  officeCtaCard: {
    backgroundColor: masariColors.softSage,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
  },
  officeCtaRow: {
    alignItems: 'center',
    gap: 12,
  },
  badgesGrid: {
    gap: 10,
  },
  badgeCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 14,
    gap: 6,
  },
  badgeCardEarned: {
    borderColor: masariColors.primary,
    backgroundColor: '#F5FBF9',
  },
  badgeTop: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyList: {
    gap: 8,
  },
  historyRow: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  txDeltas: {
    gap: 6,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: masariColors.background,
  },
  modalBody: {
    flex: 1,
  },
  modalHeader: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: masariColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: masariColors.border,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: masariColors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelScroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  howToCard: {
    borderRadius: masariRadii.lg,
    padding: 14,
    gap: 6,
  },
  levelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  levelTile: {
    width: '17.5%',
    aspectRatio: 1,
    borderRadius: masariRadii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderWidth: 1.5,
  },
  levelTileCompleted: {
    backgroundColor: masariColors.primary,
    borderColor: masariColors.primaryDeep,
  },
  levelTileAvailable: {
    backgroundColor: masariColors.softSage,
    borderColor: masariColors.primary,
  },
  levelTileLocked: {
    backgroundColor: masariColors.surfaceSubtle,
    borderColor: masariColors.border,
  },
});
