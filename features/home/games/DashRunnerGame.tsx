import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, ProgressBar, StatusBadge, TouchTarget } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii } from '@/styles/tokens';
import { triggerGameFeedback } from './gameFeedback';
import { getDashRunnerStage } from './gameLevels';
import { GamePauseOverlay } from './GamePauseOverlay';

export interface DashRunnerGameProps {
  readonly stage: number;
  readonly soundEnabled: boolean;
  readonly onToggleSound: () => void;
  readonly onRestart: () => void;
  readonly onFinish: (result: { won: boolean; score: number; bonusCoins: number }) => void;
  readonly onExit: () => void;
}

type RunnerPosture = 'run' | 'jump' | 'slide';

interface TrackEntity {
  readonly id: number;
  readonly kind: 'barrier' | 'laser' | 'drone' | 'coin' | 'shield' | 'magnet' | 'boost';
  readonly x: number;
  readonly altitude: 'low' | 'mid' | 'high';
  readonly resolved?: boolean;
}

const RUNNER_X = 18;
const GROUND_Y = 24;

export function DashRunnerGame({
  stage,
  soundEnabled,
  onToggleSound,
  onRestart,
  onFinish,
  onExit,
}: DashRunnerGameProps): React.JSX.Element {
  const { isRTL } = useAppLocale();
  const c = useCallback((en: string, ar: string) => (isRTL ? ar : en), [isRTL]);
  const config = useMemo(() => getDashRunnerStage(stage), [stage]);

  const [posture, setPosture] = useState<RunnerPosture>('run');
  const [runnerY, setRunnerY] = useState(0);
  const [distance, setDistance] = useState(0);
  const [coins, setCoins] = useState(0);
  const [lives, setLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const [magnetActive, setMagnetActive] = useState(false);
  const [boostActive, setBoostActive] = useState(false);
  const [trackOffset, setTrackOffset] = useState(0);
  const [entities, setEntities] = useState<TrackEntity[]>([]);

  const postureRef = useRef<RunnerPosture>('run');
  const runnerYRef = useRef(0);
  const velYRef = useRef(0);
  const jumpsUsedRef = useRef(0);
  const distanceRef = useRef(0);
  const coinsRef = useRef(0);
  const livesRef = useRef(3);
  const pausedRef = useRef(false);
  const magnetUntilRef = useRef(0);
  const boostUntilRef = useRef(0);
  const finishedRef = useRef(false);
  const entityIdRef = useRef(1);
  const slideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const triggerJump = useCallback(() => {
    if (finishedRef.current || pausedRef.current) return;
    if (jumpsUsedRef.current >= 2) return;
    if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    jumpsUsedRef.current += 1;
    velYRef.current = jumpsUsedRef.current === 1 ? 10.6 : 9.4;
    postureRef.current = 'jump';
    setPosture('jump');
    triggerGameFeedback(soundEnabled, 'tap');
  }, [soundEnabled]);

  const triggerSlide = useCallback(() => {
    if (finishedRef.current || pausedRef.current) return;
    if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    // Fast-drop if airborne
    if (runnerYRef.current > 0) {
      velYRef.current = -11;
    }
    postureRef.current = 'slide';
    setPosture('slide');
    triggerGameFeedback(soundEnabled, 'tap');
    slideTimerRef.current = setTimeout(() => {
      if (runnerYRef.current <= 0) {
        postureRef.current = 'run';
        setPosture('run');
      }
    }, 580);
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    };
  }, []);

  // Spawn loop
  useEffect(() => {
    const spawner = setInterval(() => {
      if (finishedRef.current || pausedRef.current) return;
      const roll = Math.random();
      const id = entityIdRef.current++;

      if (config.allowPowerUps && roll < 0.08) {
        const powerRoll = Math.random();
        const kind =
          powerRoll < 0.34 ? 'shield' : powerRoll < 0.68 ? 'magnet' : 'boost';
        setEntities((prev) => [...prev, { id, kind, x: 102, altitude: 'mid' }]);
      } else if (roll < 0.44) {
        const altRoll = Math.random();
        setEntities((prev) => [
          ...prev,
          {
            id,
            kind: 'coin',
            x: 102,
            altitude: altRoll < 0.45 ? 'low' : altRoll < 0.8 ? 'mid' : 'high',
          },
        ]);
      } else if (config.allowLaserGates && roll < 0.62) {
        setEntities((prev) => [...prev, { id, kind: 'laser', x: 102, altitude: 'low' }]);
      } else if (config.allowDrones && roll < 0.8) {
        setEntities((prev) => [...prev, { id, kind: 'drone', x: 102, altitude: 'high' }]);
      } else {
        setEntities((prev) => [...prev, { id, kind: 'barrier', x: 102, altitude: 'low' }]);
      }
    }, config.obstacleIntervalMs);

    return () => clearInterval(spawner);
  }, [
    config.allowDrones,
    config.allowLaserGates,
    config.allowPowerUps,
    config.obstacleIntervalMs,
  ]);

  // Physics & collision loop
  useEffect(() => {
    const tick = setInterval(() => {
      if (finishedRef.current || pausedRef.current) return;

      const now = Date.now();
      const isMagnet = now < magnetUntilRef.current;
      const isBoost = now < boostUntilRef.current;
      setMagnetActive(isMagnet);
      setBoostActive(isBoost);

      // Gravity & jump arc
      if (runnerYRef.current > 0 || velYRef.current !== 0) {
        runnerYRef.current = Math.max(0, runnerYRef.current + velYRef.current);
        velYRef.current -= 1.05;
        if (runnerYRef.current <= 0) {
          runnerYRef.current = 0;
          velYRef.current = 0;
          jumpsUsedRef.current = 0;
          if (postureRef.current === 'jump') {
            postureRef.current = 'run';
            setPosture('run');
          }
        }
        setRunnerY(runnerYRef.current);
      }

      const speedMul = config.speed * (isBoost ? 1.45 : 1);
      const stepX = 2.65 * speedMul;
      distanceRef.current += 2.25 * speedMul;
      setDistance(Math.floor(distanceRef.current));
      setTrackOffset((prev) => (prev + stepX * 2) % 40);

      setEntities((prev) => {
        const next: TrackEntity[] = [];
        for (const item of prev) {
          const movedX = item.x - stepX;
          if (movedX < -10) continue;

          // Magnet pulls coins in range
          if (item.kind === 'coin' && isMagnet && movedX < 46 && movedX > RUNNER_X - 4) {
            coinsRef.current += 1;
            setCoins(coinsRef.current);
            triggerGameFeedback(soundEnabled, 'pop');
            continue;
          }

          let resolved = item.resolved;
          if (!resolved && Math.abs(movedX - RUNNER_X) < 6.5) {
            const y = runnerYRef.current;
            const curPosture = postureRef.current;

            if (item.kind === 'coin') {
              const targetY =
                item.altitude === 'low' ? 0 : item.altitude === 'mid' ? 42 : 78;
              if (Math.abs(y - targetY) < 38) {
                resolved = true;
                coinsRef.current += 1;
                setCoins(coinsRef.current);
                triggerGameFeedback(soundEnabled, 'pop');
                continue;
              }
            } else if (item.kind === 'shield') {
              resolved = true;
              livesRef.current = Math.min(3, livesRef.current + 1);
              setLives(livesRef.current);
              triggerGameFeedback(soundEnabled, 'pop');
              continue;
            } else if (item.kind === 'magnet') {
              resolved = true;
              magnetUntilRef.current = now + 5000;
              triggerGameFeedback(soundEnabled, 'pop');
              continue;
            } else if (item.kind === 'boost') {
              resolved = true;
              boostUntilRef.current = now + 3500;
              triggerGameFeedback(soundEnabled, 'pop');
              continue;
            } else if (!isBoost) {
              if (item.kind === 'barrier' && y < 32) {
                resolved = true;
                livesRef.current -= 1;
                setLives(livesRef.current);
                triggerGameFeedback(soundEnabled, 'hit');
              } else if (item.kind === 'laser' && y < 58) {
                resolved = true;
                livesRef.current -= 1;
                setLives(livesRef.current);
                triggerGameFeedback(soundEnabled, 'hit');
              } else if (item.kind === 'drone' && curPosture !== 'slide' && y < 64) {
                resolved = true;
                livesRef.current -= 1;
                setLives(livesRef.current);
                triggerGameFeedback(soundEnabled, 'hit');
              }
            }
          }
          next.push({ ...item, x: movedX, resolved });
        }
        return next;
      });

      if (livesRef.current <= 0) {
        finishedRef.current = true;
        onFinish({
          won: false,
          score: Math.floor(distanceRef.current) + coinsRef.current * 18,
          bonusCoins: 0,
        });
      } else if (distanceRef.current >= config.targetDistance) {
        finishedRef.current = true;
        triggerGameFeedback(soundEnabled, 'win');
        const bonusCoins = Math.min(18, coinsRef.current + livesRef.current * 2);
        onFinish({
          won: true,
          score:
            Math.floor(distanceRef.current) +
            coinsRef.current * 28 +
            livesRef.current * 35,
          bonusCoins,
        });
      }
    }, 40);

    return () => clearInterval(tick);
  }, [config.speed, config.targetDistance, onFinish, soundEnabled]);

  const progress = Math.min(1, distance / config.targetDistance);
  const runnerBottom = GROUND_Y + runnerY;
  const runnerHeight = posture === 'slide' ? 28 : 48;

  return (
    <LinearGradient colors={['#0F172A', '#132E2C']} style={styles.container}>
      <View style={styles.hudRow}>
        <TouchTarget
          onPress={() => setPaused(true)}
          accessibilityLabel={c('Pause game', 'إيقاف مؤقت')}
          style={styles.hudBtn}>
          <Ionicons name="pause" size={18} color="#FFFFFF" />
        </TouchTarget>
        <View style={styles.hudCenter}>
          <AppText variant="subtitle" weight="700" style={styles.hudTitle}>
            {c(`Dash Runner · Stage ${stage}`, `عداء المسار · المرحلة ${stage}`)}
          </AppText>
          <AppText variant="caption" style={styles.hudSub}>
            {c(config.themeLabelEn, config.themeLabelAr)}
          </AppText>
        </View>
        <TouchTarget
          onPress={onExit}
          accessibilityLabel={c('Exit game', 'خروج')}
          style={styles.hudBtn}>
          <Ionicons name="close" size={18} color="#FFFFFF" />
        </TouchTarget>
      </View>

      <ProgressBar value={progress * 100} tone="primary" />

      <View style={styles.metaStrip}>
        <StatusBadge
          label={c(
            `${distance}/${config.targetDistance}m`,
            `${distance}/${config.targetDistance}م`,
          )}
          tone="primary"
          icon="flag-outline"
        />
        <StatusBadge
          label={c(`Coins: ${coins}`, `العملات: ${coins}`)}
          tone="warning"
          icon="cash-outline"
        />
        <StatusBadge
          label={c(`Shield: ${lives}/3`, `الدرع: ${lives}/3`)}
          tone={lives === 1 ? 'error' : 'success'}
          icon="shield-checkmark-outline"
        />
        {magnetActive ? (
          <StatusBadge label={c('Magnet', 'مغناطيس')} tone="violet" icon="magnet-outline" />
        ) : null}
        {boostActive ? (
          <StatusBadge label={c('Turbo', 'تسارع')} tone="warning" icon="flash" />
        ) : null}
      </View>

      {/* Track Viewport */}
      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(evt) => {
          touchStartYRef.current = evt.nativeEvent.pageY;
        }}
        onResponderRelease={(evt) => {
          if (touchStartYRef.current !== null) {
            const dy = evt.nativeEvent.pageY - touchStartYRef.current;
            if (dy < -18) triggerJump();
            else if (dy > 18) triggerSlide();
          }
          touchStartYRef.current = null;
        }}
        style={styles.trackStage}>
        <LinearGradient
          colors={['#0F172A', '#1E293B', '#0D3B38']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.horizonLine} />
        <View style={styles.trackFloor}>
          {[0, 1, 2, 3, 4].map((idx) => (
            <View
              key={idx}
              style={[
                styles.trackDash,
                { left: `${((idx * 25 - trackOffset / 2 + 125) % 125) - 10}%` },
              ]}
            />
          ))}
        </View>

        {/* Runner */}
        <View
          style={[
            styles.runnerBox,
            {
              left: `${RUNNER_X}%`,
              bottom: runnerBottom,
              height: runnerHeight,
              borderColor: boostActive ? '#FBBF24' : magnetActive ? '#A78BFA' : '#FFFFFF',
              backgroundColor: boostActive ? '#D97706' : '#14B8A6',
            },
          ]}>
          <Ionicons
            name={posture === 'slide' ? 'arrow-forward-circle' : 'walk'}
            size={posture === 'slide' ? 22 : 28}
            color="#FFFFFF"
          />
        </View>

        {/* Entities */}
        {entities.map((item) => {
          const bottomPos =
            item.altitude === 'high' ? 88 : item.altitude === 'mid' ? 56 : GROUND_Y;
          return (
            <View
              key={item.id}
              style={[
                styles.entityBox,
                { left: `${item.x}%`, bottom: bottomPos },
                item.kind === 'coin' && styles.coinEntity,
                item.kind === 'barrier' && styles.barrierEntity,
                item.kind === 'laser' && styles.laserEntity,
                item.kind === 'drone' && styles.droneEntity,
                (item.kind === 'shield' ||
                  item.kind === 'magnet' ||
                  item.kind === 'boost') &&
                  styles.powerUpEntity,
              ]}>
              <Ionicons
                name={
                  item.kind === 'coin'
                    ? 'logo-usd'
                    : item.kind === 'drone'
                      ? 'airplane'
                      : item.kind === 'laser'
                        ? 'flame'
                        : item.kind === 'shield'
                          ? 'shield'
                          : item.kind === 'magnet'
                            ? 'magnet'
                            : item.kind === 'boost'
                              ? 'flash'
                              : 'warning'
                }
                size={item.kind === 'coin' ? 16 : 20}
                color="#FFFFFF"
              />
            </View>
          );
        })}
      </View>

      {/* Responsive Android Touch Controls */}
      <View style={styles.controlsRow}>
        <TouchTarget
          onPress={triggerSlide}
          accessibilityLabel={c('Slide', 'انزلاق')}
          style={[styles.controlBtn, styles.slideBtn]}>
          <Ionicons name="arrow-down-circle-outline" size={24} color="#C4B5FD" />
          <AppText variant="subtitle" weight="700" style={{ color: '#C4B5FD' }}>
            {c('SLIDE', 'انزلاق')}
          </AppText>
        </TouchTarget>
        <TouchTarget
          onPress={triggerJump}
          accessibilityLabel={c('Jump or Double Jump', 'قفز أو قفز مزدوج')}
          style={[styles.controlBtn, styles.jumpBtn]}>
          <Ionicons name="arrow-up-circle-outline" size={24} color={masariColors.white} />
          <AppText variant="subtitle" weight="700" style={{ color: masariColors.white }}>
            {c('JUMP (×2)', 'قفز (×2)')}
          </AppText>
        </TouchTarget>
      </View>

      {paused ? (
        <GamePauseOverlay
          title={c('Dash Runner', 'عداء المسار')}
          level={stage}
          soundEnabled={soundEnabled}
          onResume={() => setPaused(false)}
          onRestart={() => {
            setPaused(false);
            onRestart();
          }}
          onToggleSound={onToggleSound}
          onExit={onExit}
        />
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 12,
    padding: 16,
  },
  hudRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  hudBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudCenter: {
    flex: 1,
    alignItems: 'center',
  },
  hudTitle: {
    color: masariColors.white,
  },
  hudSub: {
    color: '#94A3B8',
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  trackStage: {
    height: 235,
    borderRadius: masariRadii.xl,
    borderWidth: 1.5,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    overflow: 'hidden',
    position: 'relative',
  },
  horizonLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 78,
    height: 1,
    backgroundColor: 'rgba(94, 234, 212, 0.18)',
  },
  trackFloor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: GROUND_Y,
    backgroundColor: '#0A1F1E',
    borderTopWidth: 2,
    borderTopColor: '#2DD4BF',
    justifyContent: 'center',
  },
  trackDash: {
    position: 'absolute',
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(94, 234, 212, 0.35)',
  },
  runnerBox: {
    position: 'absolute',
    width: 38,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entityBox: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinEntity: {
    backgroundColor: '#D97706',
    borderWidth: 2,
    borderColor: '#FDE047',
  },
  barrierEntity: {
    backgroundColor: '#DC2626',
    borderRadius: 8,
    height: 36,
  },
  laserEntity: {
    backgroundColor: '#E11D48',
    borderRadius: 8,
    height: 60,
    borderWidth: 1.5,
    borderColor: '#FDA4AF',
  },
  droneEntity: {
    backgroundColor: '#7C3AED',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
  },
  powerUpEntity: {
    backgroundColor: '#0284C7',
    borderWidth: 2,
    borderColor: '#BAE6FD',
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  controlBtn: {
    flex: 1,
    height: 64,
    borderRadius: masariRadii.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  slideBtn: {
    backgroundColor: 'rgba(139, 92, 246, 0.18)',
    borderWidth: 1.5,
    borderColor: '#8B5CF6',
  },
  jumpBtn: {
    backgroundColor: masariColors.primary,
    borderWidth: 1.5,
    borderColor: '#2DD4BF',
  },
});
