import type { GameId } from '../careerActivities';

export interface GameMeta {
  readonly id: GameId;
  readonly titleEn: string;
  readonly titleAr: string;
  readonly subtitleEn: string;
  readonly subtitleAr: string;
  readonly howToPlayEn: string;
  readonly howToPlayAr: string;
  readonly mechanicTagEn: string;
  readonly mechanicTagAr: string;
  readonly icon: string;
  readonly accentColor: string;
  readonly gradientColors: readonly [string, string];
  readonly softColor: string;
}

export const GAME_META: Readonly<Record<GameId, GameMeta>> = {
  bubblePop: {
    id: 'bubblePop',
    titleEn: 'Bubble Pop',
    titleAr: 'فقاعات الألوان',
    subtitleEn: 'Tactical orb matching with frost shields, bombs, and line-clear surges.',
    subtitleAr: 'تطابق تكتيكي للفقاعات مع دروع الجليد والقنابل وموجات المسح.',
    howToPlayEn:
      'Tap a column to preview trajectory and fire. Match 3+ same-colour orbs, crack Frost orbs with adjacent pops, and trigger Bombs or Lightning.',
    howToPlayAr:
      'اضغط على العمود لمعاينة المسار والإطلاق. طابق 3 فقاعات أو أكثر، واكسر فقاعات الجليد، واستخدم القنابل والبرق.',
    mechanicTagEn: '30 Boards · Frost, Bomb & Lightning',
    mechanicTagAr: '30 لوحة · جليد وقنابل وبرق',
    icon: 'color-palette-outline',
    accentColor: '#12635F',
    gradientColors: ['#0F3F3C', '#12635F'],
    softColor: '#E1F1EC',
  },
  connectQuest: {
    id: 'connectQuest',
    titleEn: 'Connect Quest',
    titleAr: 'تحدي التوصيل',
    subtitleEn: 'Route non-crossing circuit paths around blocked nodes across 30 grids.',
    subtitleAr: 'ارسم مسارات متصلة غير متقاطعة حول العوائق عبر 30 شبكة.',
    howToPlayEn:
      'Drag from any glowing node to its matching pair along open cells. Avoid blocked obsidian tiles and never cross another circuit.',
    howToPlayAr:
      'اسحب من أي نقطة مضيئة إلى مثيلتها عبر المربعات المفتوحة. تجنب المربعات المغلقة ولا تقاطع المسارات.',
    mechanicTagEn: '30 Grids · Blocked Nodes & Circuits',
    mechanicTagAr: '30 شبكة · عوائق ومسارات ذكية',
    icon: 'git-network-outline',
    accentColor: '#7656B5',
    gradientColors: ['#2E1F5E', '#5B3E96'],
    softColor: '#F0EAFE',
  },
  dashRunner: {
    id: 'dashRunner',
    titleEn: 'Dash Runner',
    titleAr: 'عداء المسار',
    subtitleEn: 'High-tempo skyline runner with double-jump, slides, shields & magnets.',
    subtitleAr: 'عداء سريع مع القفز المزدوج والانزلاق والدروع والمغناطيس.',
    howToPlayEn:
      'Jump (tap twice for double-jump) over barriers & laser gates, Slide under drones, and grab Shield, Magnet, and Boost orbs.',
    howToPlayAr:
      'اقفز (اضغط مرتين للقفز المزدوج) فوق الحواجز والليزر، وانزلق تحت الطائرات، واجمع الدروع والمغناطيس.',
    mechanicTagEn: '30 Stages · Power-Ups & Laser Gates',
    mechanicTagAr: '30 مرحلة · قدرات خاصة وبوابات ليزر',
    icon: 'flash-outline',
    accentColor: '#B45309',
    gradientColors: ['#451A03', '#92400E'],
    softColor: '#FEF3C7',
  },
};

export const BUBBLE_COLORS = [
  '#14B8A6', // Teal
  '#8B5CF6', // Indigo-Violet
  '#F43F5E', // Crimson Rose
  '#F59E0B', // Amber Gold
  '#0EA5E9', // Sky Cyan
  '#10B981', // Emerald
] as const;

export type BubbleCellKind =
  | { readonly type: 'empty' }
  | { readonly type: 'color'; readonly colorIndex: number }
  | { readonly type: 'ice'; readonly colorIndex: number }
  | { readonly type: 'bomb' }
  | { readonly type: 'rainbow' }
  | { readonly type: 'lightning' }
  | { readonly type: 'stone' };

export interface BubblePopLevel {
  readonly level: number;
  readonly cols: number;
  readonly rows: number;
  readonly initialFilledRows: number;
  readonly colorCount: number;
  readonly maxShots: number;
  readonly targetPops: number;
  readonly hasBomb: boolean;
  readonly hasRainbow: boolean;
  readonly hasLightning: boolean;
  readonly iceCount: number;
  readonly stoneCount: number;
  readonly grid: readonly (readonly BubbleCellKind[])[];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getBubblePopLevel(level: number): BubblePopLevel {
  const lvl = Math.max(1, Math.min(30, Math.floor(level)));
  const cols = lvl <= 9 ? 6 : lvl <= 20 ? 7 : 8;
  const rows = 8;
  const initialFilledRows = lvl <= 7 ? 3 : lvl <= 19 ? 4 : 5;
  const colorCount = lvl <= 4 ? 3 : lvl <= 14 ? 4 : lvl <= 23 ? 5 : 6;
  const targetPops = 12 + lvl * 2;
  const maxShots = Math.max(13, 17 + Math.floor(lvl * 0.45));
  const hasBomb = lvl >= 3;
  const hasRainbow = lvl >= 5;
  const hasLightning = lvl >= 7;
  const iceTarget = lvl >= 4 ? Math.min(6, Math.floor((lvl - 2) / 3)) : 0;
  const stoneTarget = lvl >= 8 ? Math.min(4, Math.floor((lvl - 5) / 4)) : 0;

  const rng = seededRand(lvl * 7919 + 101);
  const grid: BubbleCellKind[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ type: 'empty' })),
  );

  for (let r = 0; r < initialFilledRows; r++) {
    for (let c = 0; c < cols; c++) {
      if (lvl % 3 === 0 && r === initialFilledRows - 1 && c % 2 === 1) {
        continue;
      }
      if (lvl % 5 === 0 && r > 0 && (c === 0 || c === cols - 1) && r % 2 === 1) {
        continue;
      }
      const colorIndex = Math.floor(rng() * colorCount);
      grid[r]![c] = { type: 'color', colorIndex };
    }
  }

  let icePlaced = 0;
  for (let attempt = 0; attempt < 24 && icePlaced < iceTarget; attempt++) {
    const r = Math.floor(rng() * initialFilledRows);
    const c = Math.floor(rng() * cols);
    const cell = grid[r]?.[c];
    if (cell?.type === 'color') {
      grid[r]![c] = { type: 'ice', colorIndex: cell.colorIndex };
      icePlaced++;
    }
  }

  let stonesPlaced = 0;
  for (let attempt = 0; attempt < 24 && stonesPlaced < stoneTarget; attempt++) {
    const r = Math.min(initialFilledRows - 1, 1 + Math.floor(rng() * Math.max(1, initialFilledRows - 1)));
    const c = 1 + Math.floor(rng() * Math.max(1, cols - 2));
    if (grid[r]?.[c]?.type === 'color') {
      grid[r]![c] = { type: 'stone' };
      stonesPlaced++;
    }
  }

  return {
    level: lvl,
    cols,
    rows,
    initialFilledRows,
    colorCount,
    maxShots,
    targetPops,
    hasBomb,
    hasRainbow,
    hasLightning,
    iceCount: icePlaced,
    stoneCount: stonesPlaced,
    grid,
  };
}

export const CONNECT_COLORS = [
  '#14B8A6', // Teal
  '#8B5CF6', // Violet
  '#F43F5E', // Crimson
  '#F59E0B', // Amber
  '#0EA5E9', // Cyan
  '#10B981', // Emerald
] as const;

export interface ConnectPair {
  readonly colorIndex: number;
  readonly start: readonly [number, number];
  readonly end: readonly [number, number];
}

export interface ConnectQuestLevel {
  readonly level: number;
  readonly size: number;
  readonly pairs: readonly ConnectPair[];
  readonly blocked: readonly (readonly [number, number])[];
}

/**
 * Generates a guaranteed-solvable non-crossing dot puzzle for levels 1..30
 * by building a serpentine Hamiltonian path and carving optional blocked cells
 * only from the path's outer tips so the remaining open cells remain 100% solvable.
 */
export function getConnectQuestLevel(level: number): ConnectQuestLevel {
  const lvl = Math.max(1, Math.min(30, Math.floor(level)));
  const size = lvl <= 5 ? 4 : lvl <= 15 ? 5 : lvl <= 24 ? 6 : 7;
  const pairCount =
    size === 4 ? (lvl <= 2 ? 3 : 4) : size === 5 ? (lvl <= 10 ? 4 : 5) : size === 6 ? 5 : 6;

  const fullPath: [number, number][] = [];
  const transpose = lvl % 2 === 0;
  const flipRow = lvl % 3 === 0;
  const flipCol = lvl % 4 === 0;

  for (let r = 0; r < size; r++) {
    const rowOrder = r % 2 === 0 ? [...Array(size).keys()] : [...Array(size).keys()].reverse();
    for (const c of rowOrder) {
      let rr = flipRow ? size - 1 - r : r;
      let cc = flipCol ? size - 1 - c : c;
      if (transpose) {
        const tmp = rr;
        rr = cc;
        cc = tmp;
      }
      fullPath.push([rr, cc]);
    }
  }

  // Reserve outer path cells as blocked obstacles on levels >= 5 without breaking contiguity
  const maxBlocked = lvl < 5 ? 0 : Math.min(4, Math.floor((lvl - 3) / 5) + 1);
  const minOpenNeeded = pairCount * 3;
  const blockedCount = Math.min(maxBlocked, Math.max(0, fullPath.length - minOpenNeeded));
  const headTrim = Math.floor(blockedCount / 2);
  const tailTrim = blockedCount - headTrim;

  const blocked: [number, number][] = [
    ...fullPath.slice(0, headTrim),
    ...fullPath.slice(fullPath.length - tailTrim),
  ];
  const openPath = fullPath.slice(headTrim, fullPath.length - tailTrim);

  const rng = seededRand(lvl * 3571 + 47);
  const lengths = Array.from({ length: pairCount }, () => 3);
  let remaining = openPath.length - pairCount * 3;
  while (remaining > 0) {
    const idx = Math.floor(rng() * pairCount);
    lengths[idx]!++;
    remaining--;
  }

  const pairs: ConnectPair[] = [];
  let cursor = 0;
  for (let i = 0; i < pairCount; i++) {
    const segLen = lengths[i]!;
    const start = openPath[cursor]!;
    const end = openPath[cursor + segLen - 1]!;
    pairs.push({
      colorIndex: i,
      start,
      end,
    });
    cursor += segLen;
  }

  return {
    level: lvl,
    size,
    pairs,
    blocked,
  };
}

export interface DashRunnerStage {
  readonly stage: number;
  readonly targetDistance: number;
  readonly speed: number;
  readonly obstacleIntervalMs: number;
  readonly targetCoins: number;
  readonly allowDrones: boolean;
  readonly allowLaserGates: boolean;
  readonly allowPowerUps: boolean;
  readonly themeLabelEn: string;
  readonly themeLabelAr: string;
}

export function getDashRunnerStage(stage: number): DashRunnerStage {
  const st = Math.max(1, Math.min(30, Math.floor(stage)));
  const targetDistance = 200 + st * 24;
  const speed = 1 + (st - 1) * 0.048;
  const obstacleIntervalMs = Math.max(640, 1420 - st * 24);
  const targetCoins = Math.min(20, 5 + Math.floor(st / 2));
  const allowDrones = st >= 3;
  const allowPowerUps = st >= 4;
  const allowLaserGates = st >= 7;
  const tier = Math.floor((st - 1) / 10);
  const themes: readonly [string, string][] = [
    ['Marina Promenade', 'ممشى المارينا'],
    ['Innovation Viaduct', 'جسر الابتكار'],
    ['Skyline Apex', 'قمة الأفق'],
  ];
  const [themeLabelEn, themeLabelAr] = themes[tier] ?? themes[0]!;

  return {
    stage: st,
    targetDistance,
    speed,
    obstacleIntervalMs,
    targetCoins,
    allowDrones,
    allowLaserGates,
    allowPowerUps,
    themeLabelEn,
    themeLabelAr,
  };
}
