import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText, ProgressBar, SecondaryButton, StatusBadge, TouchTarget } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii } from '@/styles/tokens';
import { triggerGameFeedback } from './gameFeedback';
import { CONNECT_COLORS, getConnectQuestLevel } from './gameLevels';
import { GamePauseOverlay } from './GamePauseOverlay';

export interface ConnectQuestGameProps {
  readonly level: number;
  readonly soundEnabled: boolean;
  readonly onToggleSound: () => void;
  readonly onRestart: () => void;
  readonly onFinish: (result: { won: boolean; score: number; bonusCoins: number }) => void;
  readonly onExit: () => void;
}

type Coord = readonly [number, number];
type PathsMap = Record<number, Coord[]>;

function sameCoord(a: Coord, b: Coord): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

function isAdjacent(a: Coord, b: Coord): boolean {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
}

export function ConnectQuestGame({
  level,
  soundEnabled,
  onToggleSound,
  onRestart,
  onFinish,
  onExit,
}: ConnectQuestGameProps): React.JSX.Element {
  const { isRTL } = useAppLocale();
  const c = useCallback((en: string, ar: string) => (isRTL ? ar : en), [isRTL]);
  const { width } = useWindowDimensions();
  const config = useMemo(() => getConnectQuestLevel(level), [level]);

  const [paths, setPaths] = useState<PathsMap>({});
  const [moves, setMoves] = useState(0);
  const [paused, setPaused] = useState(false);
  const activeColorRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const pathsRef = useRef<PathsMap>({});

  useEffect(() => {
    pathsRef.current = paths;
  }, [paths]);

  const boardSize = Math.min(width - 48, 340);
  const cellSize = boardSize / config.size;

  const isBlocked = useCallback(
    (coord: Coord) => config.blocked.some((b) => sameCoord(b, coord)),
    [config.blocked],
  );

  const isPairComplete = useCallback(
    (colorIdx: number, currentPaths: PathsMap): boolean => {
      const pair = config.pairs[colorIdx];
      const path = currentPaths[colorIdx];
      if (!pair || !path || path.length < 2) return false;
      const first = path[0]!;
      const last = path[path.length - 1]!;
      return (
        (sameCoord(first, pair.start) && sameCoord(last, pair.end)) ||
        (sameCoord(first, pair.end) && sameCoord(last, pair.start))
      );
    },
    [config.pairs],
  );

  const connectedCount = useMemo(
    () => config.pairs.filter((p) => isPairComplete(p.colorIndex, paths)).length,
    [config.pairs, isPairComplete, paths],
  );

  const openCellsCount = config.size * config.size - config.blocked.length;
  const filledCellsCount = useMemo(
    () => Object.values(paths).reduce((acc, p) => acc + p.length, 0),
    [paths],
  );
  const coveragePct = Math.min(
    100,
    Math.round((filledCellsCount / Math.max(1, openCellsCount)) * 100),
  );

  const checkWin = useCallback(
    (nextPaths: PathsMap, nextMoves: number) => {
      if (finishedRef.current) return;
      const allDone = config.pairs.every((p) => isPairComplete(p.colorIndex, nextPaths));
      if (allDone) {
        finishedRef.current = true;
        triggerGameFeedback(soundEnabled, 'win');
        const bonusCoins = Math.max(2, 14 - Math.floor(nextMoves / 3));
        onFinish({
          won: true,
          score: 220 + config.level * 28 + bonusCoins * 5,
          bonusCoins,
        });
      }
    },
    [config.level, config.pairs, isPairComplete, onFinish, soundEnabled],
  );

  const findEndpointColor = useCallback(
    (coord: Coord): number | null => {
      for (const pair of config.pairs) {
        if (sameCoord(coord, pair.start) || sameCoord(coord, pair.end)) {
          return pair.colorIndex;
        }
      }
      return null;
    },
    [config.pairs],
  );

  const cellFromTouch = useCallback(
    (x: number, y: number): Coord | null => {
      const col = Math.floor(x / cellSize);
      const row = Math.floor(y / cellSize);
      if (row < 0 || row >= config.size || col < 0 || col >= config.size) return null;
      return [row, col];
    },
    [cellSize, config.size],
  );

  const handleTouchStart = useCallback(
    (x: number, y: number) => {
      if (finishedRef.current || paused) return;
      const cell = cellFromTouch(x, y);
      if (!cell || isBlocked(cell)) return;

      const endpointColor = findEndpointColor(cell);
      if (endpointColor !== null) {
        activeColorRef.current = endpointColor;
        triggerGameFeedback(soundEnabled, 'tap');
        setMoves((m) => m + 1);
        setPaths((prev) => ({ ...prev, [endpointColor]: [cell] }));
        return;
      }

      for (const [colorKey, path] of Object.entries(pathsRef.current)) {
        const idx = path.findIndex((p) => sameCoord(p, cell));
        if (idx >= 0) {
          const cIdx = Number(colorKey);
          activeColorRef.current = cIdx;
          triggerGameFeedback(soundEnabled, 'tap');
          setPaths((prev) => ({ ...prev, [cIdx]: path.slice(0, idx + 1) }));
          return;
        }
      }
      activeColorRef.current = null;
    },
    [cellFromTouch, findEndpointColor, isBlocked, paused, soundEnabled],
  );

  const handleTouchMove = useCallback(
    (x: number, y: number) => {
      const colorIdx = activeColorRef.current;
      if (colorIdx === null || finishedRef.current || paused) return;
      const cell = cellFromTouch(x, y);
      if (!cell || isBlocked(cell)) return;

      const currentPaths = pathsRef.current;
      const curPath = currentPaths[colorIdx] ?? [];
      if (curPath.length === 0) return;

      const last = curPath[curPath.length - 1]!;
      if (sameCoord(last, cell)) return;

      if (curPath.length >= 2 && sameCoord(curPath[curPath.length - 2]!, cell)) {
        const trimmed = curPath.slice(0, -1);
        setPaths((prev) => ({ ...prev, [colorIdx]: trimmed }));
        return;
      }

      if (!isAdjacent(last, cell)) return;
      if (curPath.some((p) => sameCoord(p, cell))) return;

      const endpointColor = findEndpointColor(cell);
      if (endpointColor !== null && endpointColor !== colorIdx) return;

      for (const [otherKey, otherPath] of Object.entries(currentPaths)) {
        if (Number(otherKey) !== colorIdx && otherPath.some((p) => sameCoord(p, cell))) {
          return;
        }
      }

      if (isPairComplete(colorIdx, currentPaths)) return;

      const nextPath = [...curPath, cell];
      const nextPaths = { ...currentPaths, [colorIdx]: nextPath };
      if (endpointColor === colorIdx) {
        triggerGameFeedback(soundEnabled, 'pop');
      }
      setPaths(nextPaths);
      checkWin(nextPaths, moves + 1);
    },
    [
      cellFromTouch,
      checkWin,
      findEndpointColor,
      isBlocked,
      isPairComplete,
      moves,
      paused,
      soundEnabled,
    ],
  );

  const handleReset = () => {
    triggerGameFeedback(soundEnabled, 'tap');
    setPaths({});
    setMoves(0);
    activeColorRef.current = null;
  };

  return (
    <LinearGradient colors={['#0F172A', '#1E1B4B']} style={styles.container}>
      <View style={styles.hudRow}>
        <TouchTarget
          onPress={() => setPaused(true)}
          accessibilityLabel={c('Pause game', 'إيقاف مؤقت')}
          style={styles.hudBtn}>
          <Ionicons name="pause" size={18} color="#FFFFFF" />
        </TouchTarget>
        <View style={styles.hudCenter}>
          <AppText variant="subtitle" weight="700" style={styles.hudTitle}>
            {c(`Connect Quest · Lv ${level}`, `تحدي التوصيل · م ${level}`)}
          </AppText>
          <AppText variant="caption" style={styles.hudSub}>
            {c(
              `Grid ${config.size}×${config.size} · ${connectedCount}/${config.pairs.length} circuits`,
              `شبكة ${config.size}×${config.size} · ${connectedCount}/${config.pairs.length} مسارات`,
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

      <ProgressBar
        value={(connectedCount / Math.max(1, config.pairs.length)) * 100}
        tone="violet"
      />

      <View style={styles.metaStrip}>
        <StatusBadge
          label={c(
            `Circuits: ${connectedCount}/${config.pairs.length}`,
            `المسارات: ${connectedCount}/${config.pairs.length}`,
          )}
          tone="violet"
          icon="git-network-outline"
        />
        <StatusBadge
          label={c(`Moves: ${moves}`, `الحركات: ${moves}`)}
          tone="neutral"
          icon="hand-left-outline"
        />
        <StatusBadge
          label={c(`Grid: ${coveragePct}%`, `التغطية: ${coveragePct}%`)}
          tone="primary"
          icon="apps-outline"
        />
      </View>

      <View style={styles.boardOuter}>
        <View
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(evt) => {
            handleTouchStart(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
          }}
          onResponderMove={(evt) => {
            handleTouchMove(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
          }}
          onResponderRelease={() => {
            activeColorRef.current = null;
          }}
          style={[styles.gridBoard, { width: boardSize, height: boardSize }]}>
          {Array.from({ length: config.size }, (_, r) => (
            <View key={r} style={styles.gridRow}>
              {Array.from({ length: config.size }, (_, col) => {
                const coord: Coord = [r, col];
                const blocked = isBlocked(coord);
                const endpointColor = findEndpointColor(coord);

                let pathColor: number | null = null;
                let pathIndex = -1;
                let activePath: Coord[] = [];
                for (const [k, p] of Object.entries(paths)) {
                  const idx = p.findIndex((pt) => sameCoord(pt, coord));
                  if (idx >= 0) {
                    pathColor = Number(k);
                    pathIndex = idx;
                    activePath = p;
                    break;
                  }
                }

                const activeColor = endpointColor ?? pathColor;
                const colorHex =
                  activeColor !== null
                    ? CONNECT_COLORS[activeColor % CONNECT_COLORS.length]!
                    : null;
                const pairDone =
                  activeColor !== null && isPairComplete(activeColor, paths);

                const neighborsInPath: Coord[] = [];
                if (pathIndex > 0) neighborsInPath.push(activePath[pathIndex - 1]!);
                if (pathIndex >= 0 && pathIndex < activePath.length - 1) {
                  neighborsInPath.push(activePath[pathIndex + 1]!);
                }
                const hasUp = neighborsInPath.some((n) => n[0] === r - 1);
                const hasDown = neighborsInPath.some((n) => n[0] === r + 1);
                const hasLeft = neighborsInPath.some((n) => n[1] === col - 1);
                const hasRight = neighborsInPath.some((n) => n[1] === col + 1);
                const pipeThickness = Math.max(8, cellSize * 0.24);

                return (
                  <View
                    key={`${r}:${col}`}
                    pointerEvents="none"
                    style={[
                      styles.gridCell,
                      {
                        width: cellSize,
                        height: cellSize,
                        backgroundColor: blocked
                          ? '#1E293B'
                          : pathColor !== null && colorHex
                            ? `${colorHex}1F`
                            : 'rgba(15, 23, 42, 0.86)',
                      },
                    ]}>
                    {blocked ? (
                      <Ionicons
                        name="cube-outline"
                        size={cellSize * 0.42}
                        color="#475569"
                      />
                    ) : null}

                    {/* Directional Circuit Pipes */}
                    {colorHex && pathIndex >= 0 ? (
                      <>
                        {hasUp ? (
                          <View
                            style={{
                              position: 'absolute',
                              top: 0,
                              height: cellSize / 2,
                              width: pipeThickness,
                              backgroundColor: colorHex,
                            }}
                          />
                        ) : null}
                        {hasDown ? (
                          <View
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              height: cellSize / 2,
                              width: pipeThickness,
                              backgroundColor: colorHex,
                            }}
                          />
                        ) : null}
                        {hasLeft ? (
                          <View
                            style={{
                              position: 'absolute',
                              left: 0,
                              width: cellSize / 2,
                              height: pipeThickness,
                              backgroundColor: colorHex,
                            }}
                          />
                        ) : null}
                        {hasRight ? (
                          <View
                            style={{
                              position: 'absolute',
                              right: 0,
                              width: cellSize / 2,
                              height: pipeThickness,
                              backgroundColor: colorHex,
                            }}
                          />
                        ) : null}
                        <View
                          style={{
                            width: pipeThickness,
                            height: pipeThickness,
                            borderRadius: pipeThickness / 2,
                            backgroundColor: colorHex,
                          }}
                        />
                      </>
                    ) : null}

                    {/* Glowing Endpoint Node */}
                    {endpointColor !== null && colorHex ? (
                      <View
                        style={[
                          styles.dotNode,
                          {
                            width: cellSize * 0.62,
                            height: cellSize * 0.62,
                            borderRadius: cellSize * 0.31,
                            backgroundColor: colorHex,
                            borderColor: pairDone ? '#FDE047' : 'rgba(255,255,255,0.85)',
                          },
                        ]}>
                        {pairDone ? (
                          <Ionicons name="checkmark" size={cellSize * 0.3} color="#FFFFFF" />
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <SecondaryButton
        label={c('Reset Puzzle', 'إعادة ضبط اللغز')}
        icon="refresh-outline"
        onPress={handleReset}
      />

      {paused ? (
        <GamePauseOverlay
          title={c('Connect Quest', 'تحدي التوصيل')}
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
    gap: 8,
    flexWrap: 'wrap',
  },
  boardOuter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  gridBoard: {
    borderWidth: 2,
    borderColor: 'rgba(139, 92, 246, 0.5)',
    borderRadius: masariRadii.lg,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  gridRow: {
    flexDirection: 'row',
  },
  gridCell: {
    borderWidth: 0.5,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotNode: {
    position: 'absolute',
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
