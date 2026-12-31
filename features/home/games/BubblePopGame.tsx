import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText, ProgressBar, StatusBadge, TouchTarget } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii } from '@/styles/tokens';
import { triggerGameFeedback } from './gameFeedback';
import {
  BUBBLE_COLORS,
  getBubblePopLevel,
  type BubbleCellKind,
} from './gameLevels';
import { GamePauseOverlay } from './GamePauseOverlay';

export interface BubblePopGameProps {
  readonly level: number;
  readonly soundEnabled: boolean;
  readonly onToggleSound: () => void;
  readonly onRestart: () => void;
  readonly onFinish: (result: { won: boolean; score: number; bonusCoins: number }) => void;
  readonly onExit: () => void;
}

type ShooterBubble =
  | { readonly type: 'color'; readonly colorIndex: number }
  | { readonly type: 'bomb' }
  | { readonly type: 'rainbow' }
  | { readonly type: 'lightning' };

function cloneGrid(grid: readonly (readonly BubbleCellKind[])[]): BubbleCellKind[][] {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

function getAvailableColors(grid: BubbleCellKind[][], fallbackCount: number): number[] {
  const set = new Set<number>();
  for (const row of grid) {
    for (const cell of row) {
      if (cell.type === 'color' || cell.type === 'ice') set.add(cell.colorIndex);
    }
  }
  if (set.size === 0) {
    return Array.from({ length: fallbackCount }, (_, i) => i);
  }
  return Array.from(set);
}

function nextShooterBubble(
  grid: BubbleCellKind[][],
  colorCount: number,
  hasBomb: boolean,
  hasRainbow: boolean,
  hasLightning: boolean,
): ShooterBubble {
  const colors = getAvailableColors(grid, colorCount);
  const roll = Math.random();
  if (hasBomb && roll < 0.08) return { type: 'bomb' };
  if (hasRainbow && roll >= 0.08 && roll < 0.15) return { type: 'rainbow' };
  if (hasLightning && roll >= 0.15 && roll < 0.21) return { type: 'lightning' };
  const idx = colors[Math.floor(Math.random() * colors.length)] ?? 0;
  return { type: 'color', colorIndex: idx };
}

function getNeighbors(r: number, c: number, rows: number, cols: number): [number, number][] {
  const dirs: [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const out: [number, number][] = [];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push([nr, nc]);
  }
  return out;
}

function dropFloatingClusters(grid: BubbleCellKind[][]): number {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const queue: [number, number][] = [];

  for (let c = 0; c < cols; c++) {
    if (grid[0]![c]!.type !== 'empty') {
      visited[0]![c] = true;
      queue.push([0, c]);
    }
  }

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
      if (!visited[nr]![nc] && grid[nr]![nc]!.type !== 'empty') {
        visited[nr]![nc] = true;
        queue.push([nr, nc]);
      }
    }
  }

  let dropped = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r]![c]!.type !== 'empty' && !visited[r]![c]) {
        grid[r]![c] = { type: 'empty' };
        dropped++;
      }
    }
  }
  return dropped;
}

export function BubblePopGame({
  level,
  soundEnabled,
  onToggleSound,
  onRestart,
  onFinish,
  onExit,
}: BubblePopGameProps): React.JSX.Element {
  const { isRTL } = useAppLocale();
  const c = useCallback((en: string, ar: string) => (isRTL ? ar : en), [isRTL]);
  const config = useMemo(() => getBubblePopLevel(level), [level]);

  const [grid, setGrid] = useState<BubbleCellKind[][]>(() => cloneGrid(config.grid));
  const [shotsLeft, setShotsLeft] = useState(config.maxShots);
  const [poppedCount, setPoppedCount] = useState(0);
  const [score, setScore] = useState(0);
  const [paused, setPaused] = useState(false);
  const [currentBubble, setCurrentBubble] = useState<ShooterBubble>(() =>
    nextShooterBubble(
      cloneGrid(config.grid),
      config.colorCount,
      config.hasBomb,
      config.hasRainbow,
      config.hasLightning,
    ),
  );
  const [nextBubble, setNextBubble] = useState<ShooterBubble>(() =>
    nextShooterBubble(
      cloneGrid(config.grid),
      config.colorCount,
      config.hasBomb,
      config.hasRainbow,
      config.hasLightning,
    ),
  );
  const [selectedCol, setSelectedCol] = useState(Math.floor(config.cols / 2));
  const [comboMessage, setComboMessage] = useState<string | null>(null);
  const finishedRef = useRef(false);
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [burstOpacity] = useState(() => new Animated.Value(0));

  const triggerPopVisuals = useCallback(() => {
    pulseAnim.setValue(0.95);
    burstOpacity.setValue(0.9);
    Animated.parallel([
      Animated.spring(pulseAnim, {
        toValue: 1,
        friction: 5,
        useNativeDriver: true,
      }),
      Animated.timing(burstOpacity, {
        toValue: 0,
        duration: 380,
        useNativeDriver: true,
      }),
    ]).start();
  }, [burstOpacity, pulseAnim]);

  const previewLandRow = useMemo(() => {
    for (let r = 0; r < config.rows; r++) {
      if (grid[r]?.[selectedCol]?.type === 'empty') return r;
    }
    return -1;
  }, [config.rows, grid, selectedCol]);

  const shootColumn = useCallback(
    (col: number) => {
      if (finishedRef.current || paused || shotsLeft <= 0) return;
      setSelectedCol(col);

      let landRow = -1;
      for (let r = 0; r < config.rows; r++) {
        if (grid[r]![col]!.type === 'empty') {
          landRow = r;
          break;
        }
      }
      if (landRow === -1) {
        triggerGameFeedback(soundEnabled, 'hit');
        setComboMessage(c('Column full — choose another lane', 'العمود ممتلئ — اختر مساراً آخر'));
        return;
      }

      const nextGrid = cloneGrid(grid);
      let newlyPopped = 0;
      let thawedIce = 0;

      if (currentBubble.type === 'bomb') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = landRow + dr;
            const cc = col + dc;
            if (rr >= 0 && rr < config.rows && cc >= 0 && cc < config.cols) {
              if (nextGrid[rr]![cc]!.type !== 'empty') {
                nextGrid[rr]![cc] = { type: 'empty' };
                newlyPopped++;
              }
            }
          }
        }
        newlyPopped = Math.max(1, newlyPopped) + dropFloatingClusters(nextGrid);
        setComboMessage(c(`Blast Wave +${newlyPopped}`, `موجة انفجار +${newlyPopped}`));
      } else if (currentBubble.type === 'lightning') {
        for (let cc = 0; cc < config.cols; cc++) {
          const cell = nextGrid[landRow]![cc]!;
          if (cell.type !== 'empty' && cell.type !== 'stone') {
            nextGrid[landRow]![cc] = { type: 'empty' };
            newlyPopped++;
          }
        }
        newlyPopped = Math.max(1, newlyPopped) + dropFloatingClusters(nextGrid);
        setComboMessage(c(`Row Surge +${newlyPopped}`, `مسح الصف +${newlyPopped}`));
      } else {
        let matchColor = currentBubble.type === 'color' ? currentBubble.colorIndex : -1;
        if (currentBubble.type === 'rainbow') {
          const adj = getNeighbors(landRow, col, config.rows, config.cols)
            .map(([nr, nc]) => nextGrid[nr]![nc]!)
            .find(
              (cell): cell is { type: 'color' | 'ice'; colorIndex: number } =>
                cell.type === 'color' || cell.type === 'ice',
            );
          matchColor = adj ? adj.colorIndex : 0;
        }
        nextGrid[landRow]![col] = { type: 'color', colorIndex: matchColor };

        const visited = new Set<string>();
        const cluster: [number, number][] = [];
        const queue: [number, number][] = [[landRow, col]];
        visited.add(`${landRow}:${col}`);

        while (queue.length > 0) {
          const [r, cc] = queue.shift()!;
          cluster.push([r, cc]);
          for (const [nr, nc] of getNeighbors(r, cc, config.rows, config.cols)) {
            const k = `${nr}:${nc}`;
            if (visited.has(k)) continue;
            const neighbor = nextGrid[nr]![nc]!;
            if (neighbor.type === 'color' && neighbor.colorIndex === matchColor) {
              visited.add(k);
              queue.push([nr, nc]);
            }
          }
        }

        if (cluster.length >= 3) {
          for (const [r, cc] of cluster) {
            nextGrid[r]![cc] = { type: 'empty' };
            // Thaw adjacent frost orbs
            for (const [nr, nc] of getNeighbors(r, cc, config.rows, config.cols)) {
              const adj = nextGrid[nr]![nc]!;
              if (adj.type === 'ice') {
                nextGrid[nr]![nc] = { type: 'color', colorIndex: adj.colorIndex };
                thawedIce++;
              }
            }
          }
          newlyPopped = cluster.length;
          const dropped = dropFloatingClusters(nextGrid);
          newlyPopped += dropped;
          setComboMessage(
            thawedIce > 0
              ? c(`Thawed ${thawedIce} Frost +${newlyPopped}`, `إذابة ${thawedIce} جليد +${newlyPopped}`)
              : dropped > 0
                ? c(`Cascade +${newlyPopped}!`, `سلسلة رائعة +${newlyPopped}!`)
                : c(`Match +${newlyPopped}!`, `تطابق +${newlyPopped}!`),
          );
        } else {
          setComboMessage(null);
        }
      }

      if (newlyPopped > 0) {
        triggerGameFeedback(soundEnabled, 'pop');
        triggerPopVisuals();
      } else {
        triggerGameFeedback(soundEnabled, 'tap');
      }

      const nextShots = shotsLeft - 1;
      const nextPopped = poppedCount + newlyPopped;
      const gainedScore =
        newlyPopped * 24 + thawedIce * 15 + (newlyPopped >= 5 ? 50 : 0);
      const nextScore = score + gainedScore;

      const remainingOrbs = nextGrid.reduce(
        (acc, row) =>
          acc + row.filter((cell) => cell.type === 'color' || cell.type === 'ice').length,
        0,
      );
      const won = nextPopped >= config.targetPops || remainingOrbs === 0;
      const lost = !won && nextShots <= 0;

      setGrid(nextGrid);
      setShotsLeft(nextShots);
      setPoppedCount(nextPopped);
      setScore(nextScore);
      setCurrentBubble(nextBubble);
      setNextBubble(
        nextShooterBubble(
          nextGrid,
          config.colorCount,
          config.hasBomb,
          config.hasRainbow,
          config.hasLightning,
        ),
      );

      if (won || lost) {
        finishedRef.current = true;
        triggerGameFeedback(soundEnabled, won ? 'win' : 'hit');
        const bonusCoins = won ? Math.min(18, nextShots * 2) : 0;
        onFinish({ won, score: nextScore + bonusCoins * 5, bonusCoins });
      }
    },
    [
      c,
      config,
      currentBubble,
      grid,
      nextBubble,
      onFinish,
      paused,
      poppedCount,
      score,
      shotsLeft,
      soundEnabled,
      triggerPopVisuals,
    ],
  );

  const handleSwap = () => {
    if (paused) return;
    triggerGameFeedback(soundEnabled, 'tap');
    const temp = currentBubble;
    setCurrentBubble(nextBubble);
    setNextBubble(temp);
  };

  const progress = Math.min(1, poppedCount / config.targetPops);

  const renderBubbleVisual = (cell: BubbleCellKind, size: number) => {
    if (cell.type === 'empty') {
      return (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.08)',
            backgroundColor: 'rgba(255,255,255,0.03)',
          }}
        />
      );
    }
    if (cell.type === 'stone') {
      return (
        <View
          style={[
            styles.bubbleOrb,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: '#334155',
              borderColor: '#64748B',
            },
          ]}>
          <Ionicons name="shield" size={size * 0.44} color="#CBD5E1" />
        </View>
      );
    }
    if (cell.type === 'bomb') {
      return (
        <View
          style={[
            styles.bubbleOrb,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: '#1E293B',
              borderColor: '#F59E0B',
            },
          ]}>
          <Ionicons name="flame" size={size * 0.5} color="#FBBF24" />
        </View>
      );
    }
    if (cell.type === 'lightning') {
      return (
        <View
          style={[
            styles.bubbleOrb,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: '#0284C7',
              borderColor: '#BAE6FD',
            },
          ]}>
          <Ionicons name="flash" size={size * 0.5} color="#FEF08A" />
        </View>
      );
    }
    if (cell.type === 'rainbow') {
      return (
        <View
          style={[
            styles.bubbleOrb,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: '#7C3AED',
              borderColor: '#FDE047',
            },
          ]}>
          <Ionicons name="sparkles" size={size * 0.46} color="#FFFFFF" />
        </View>
      );
    }
    const bg = BUBBLE_COLORS[cell.colorIndex % BUBBLE_COLORS.length]!;
    const isIce = cell.type === 'ice';
    return (
      <View
        style={[
          styles.bubbleOrb,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: bg,
            borderColor: isIce ? '#E0F2FE' : 'rgba(255,255,255,0.45)',
            borderWidth: isIce ? 3 : 1.5,
          },
        ]}>
        <View style={styles.bubbleShine} />
        {isIce ? (
          <Ionicons name="snow-outline" size={size * 0.46} color="#FFFFFF" />
        ) : null}
      </View>
    );
  };

  const orbSize = config.cols <= 6 ? 38 : config.cols === 7 ? 34 : 30;

  return (
    <LinearGradient colors={['#0B1F1E', '#132E2C']} style={styles.container}>
      {/* Minimal Glass HUD */}
      <View style={styles.hudRow}>
        <TouchTarget
          onPress={() => setPaused(true)}
          accessibilityLabel={c('Pause game', 'إيقاف مؤقت')}
          style={styles.hudBtn}>
          <Ionicons name="pause" size={18} color="#FFFFFF" />
        </TouchTarget>
        <View style={styles.hudCenter}>
          <AppText variant="subtitle" weight="700" style={styles.hudTitle}>
            {c(`Bubble Pop · Lv ${level}`, `فقاعات الألوان · م ${level}`)}
          </AppText>
          <AppText variant="caption" style={styles.hudSub}>
            {c(
              `Objective: ${poppedCount}/${config.targetPops} popped`,
              `الهدف: ${poppedCount}/${config.targetPops}`,
            )}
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
          label={c(`Shots: ${shotsLeft}`, `الرميات: ${shotsLeft}`)}
          tone={shotsLeft <= 4 ? 'warning' : 'primary'}
          icon="locate-outline"
        />
        <StatusBadge
          label={c(`Score: ${score}`, `النقاط: ${score}`)}
          tone="violet"
          icon="star-outline"
        />
        {comboMessage ? <StatusBadge label={comboMessage} tone="success" /> : null}
      </View>

      {/* Arena Board */}
      <Animated.View style={[styles.boardCard, { transform: [{ scale: pulseAnim }] }]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.burstGlow, { opacity: burstOpacity }]}
        />

        {grid.map((row, rIdx) => (
          <View key={rIdx} style={styles.boardRow}>
            {row.map((cell, cIdx) => {
              const isAimPath =
                cIdx === selectedCol &&
                previewLandRow >= 0 &&
                rIdx >= previewLandRow &&
                cell.type === 'empty';
              const isLandingSpot = cIdx === selectedCol && rIdx === previewLandRow;

              return (
                <Pressable
                  key={`${rIdx}:${cIdx}`}
                  onPress={() => shootColumn(cIdx)}
                  style={[
                    styles.cellSlot,
                    cIdx === selectedCol && styles.selectedColHighlight,
                  ]}>
                  {renderBubbleVisual(cell, orbSize)}
                  {isAimPath ? (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.aimDot,
                        isLandingSpot && styles.aimLandingRing,
                      ]}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}

        {/* Aim Targets */}
        <View style={styles.aimRow}>
          {Array.from({ length: config.cols }, (_, cIdx) => (
            <Pressable
              key={cIdx}
              onPress={() => shootColumn(cIdx)}
              style={[
                styles.aimArrowBtn,
                { width: orbSize },
                selectedCol === cIdx && styles.aimArrowBtnActive,
              ]}>
              <Ionicons
                name="chevron-up"
                size={16}
                color={selectedCol === cIdx ? '#0B1F1E' : '#5EEAD4'}
              />
            </Pressable>
          ))}
        </View>
      </Animated.View>

      {/* Launcher Bar */}
      <View style={styles.launcherBar}>
        <View style={styles.launcherSide}>
          <AppText variant="caption" style={styles.hudSub}>
            {c('Active', 'الحالية')}
          </AppText>
          {renderBubbleVisual(currentBubble, 44)}
        </View>

        <TouchTarget
          onPress={handleSwap}
          accessibilityLabel={c('Swap bubble', 'تبديل الفقاعة')}
          style={styles.swapBtn}>
          <Ionicons name="swap-horizontal" size={20} color="#5EEAD4" />
          <AppText variant="caption" weight="700" style={{ color: '#5EEAD4' }}>
            {c('Swap', 'تبديل')}
          </AppText>
        </TouchTarget>

        <View style={styles.launcherSide}>
          <AppText variant="caption" style={styles.hudSub}>
            {c('Next', 'التالية')}
          </AppText>
          {renderBubbleVisual(nextBubble, 34)}
        </View>
      </View>

      {paused ? (
        <GamePauseOverlay
          title={c('Bubble Pop', 'فقاعات الألوان')}
          level={level}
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
    gap: 10,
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
    alignItems: 'center',
  },
  boardCard: {
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    borderRadius: masariRadii.xl,
    borderWidth: 1,
    borderColor: 'rgba(94, 234, 212, 0.22)',
    paddingVertical: 12,
    paddingHorizontal: 8,
    gap: 6,
    alignItems: 'center',
    overflow: 'hidden',
  },
  burstGlow: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
  },
  boardRow: {
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
  },
  cellSlot: {
    padding: 2,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedColHighlight: {
    backgroundColor: 'rgba(94, 234, 212, 0.08)',
  },
  aimDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(94, 234, 212, 0.55)',
  },
  aimLandingRing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#5EEAD4',
  },
  bubbleOrb: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bubbleShine: {
    position: 'absolute',
    top: 4,
    left: 6,
    width: 10,
    height: 5,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
  aimRow: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 6,
  },
  aimArrowBtn: {
    height: 32,
    borderRadius: masariRadii.sm,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(94, 234, 212, 0.28)',
  },
  aimArrowBtnActive: {
    backgroundColor: '#5EEAD4',
    borderColor: '#5EEAD4',
  },
  launcherBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  launcherSide: {
    alignItems: 'center',
    gap: 4,
  },
  swapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(94, 234, 212, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(94, 234, 212, 0.35)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: masariRadii.pill,
  },
});
