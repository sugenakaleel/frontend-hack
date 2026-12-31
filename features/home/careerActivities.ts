type Pair = readonly [string, string];

type Question = {
  id: string;
  prompt: Pair;
  choices: readonly Pair[];
  correct: number;
  explain: Pair;
};

export type GameId = 'bubblePop' | 'connectQuest' | 'dashRunner';

export type TaskCategory = 'learning' | 'practice' | 'interview' | 'workplace';

export type OfficeSlot =
  | 'theme'
  | 'desk'
  | 'chair'
  | 'monitor'
  | 'lamp'
  | 'plant'
  | 'decor';

export type ActivityRewardKind =
  | 'workplace_lab'
  | 'career_play'
  | 'virtual_task'
  | 'lesson'
  | 'mock_interview'
  | 'game_win'
  | 'game_entry'
  | 'office_purchase';

export interface RewardTransaction {
  readonly id: string;
  readonly kind: ActivityRewardKind;
  readonly titleEn: string;
  readonly titleAr: string;
  readonly energyDelta: number;
  readonly coinsDelta: number;
  readonly xpDelta: number;
  readonly createdAt: string;
}

export interface GameProgress {
  readonly unlockedLevel: number;
  readonly completedLevels: readonly number[];
  readonly bestScores: Readonly<Record<number, number>>;
}

export interface OfficeState {
  readonly themeId: string;
  readonly ownedItemIds: readonly string[];
  readonly equippedBySlot: Readonly<Record<OfficeSlot, string>>;
}

export interface DailyPlayState {
  readonly date: string;
  readonly count: number;
}

export interface WorkspaceTask {
  readonly id: string;
  readonly title: string;
  readonly done: boolean;
  readonly category?: TaskCategory;
}

export interface OfficeCatalogItem {
  readonly id: string;
  readonly slot: OfficeSlot;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly descriptionEn: string;
  readonly descriptionAr: string;
  readonly cost: number;
  readonly icon: string;
  readonly accentColor: string;
}

export interface AchievementBadge {
  readonly id: string;
  readonly titleEn: string;
  readonly titleAr: string;
  readonly descriptionEn: string;
  readonly descriptionAr: string;
  readonly icon: string;
  readonly earned: boolean;
  readonly category: 'practice' | 'games' | 'workplace';
}

export const MAX_GAME_LEVEL = 30;

export const PLAY_ENERGY_CONFIG = {
  gameEntryCost: 1,
  dailyGameLimit: 15,
  rewardsByKind: {
    workplace_lab: 1,
    career_play: 2,
    virtual_task: 1,
    lesson: 2,
    mock_interview: 3,
  },
  gameLevelCompletion: {
    baseCoins: 25,
    coinsPerLevelStep: 3,
    baseXp: 40,
    xpPerLevelStep: 5,
    bonusCoins: 10,
  },
} as const;

export const OFFICE_CATALOG: readonly OfficeCatalogItem[] = [
  // Themes
  {
    id: 'theme-oasis',
    slot: 'theme',
    nameEn: 'Desert Oasis Studio',
    nameAr: 'استوديو واحة الصحراء',
    descriptionEn: 'Calm warm sand and sage tones for focused study.',
    descriptionAr: 'ألوان رملية هادئة مع لمسات خضراء للدراسة المركزة.',
    cost: 0,
    icon: 'sunny-outline',
    accentColor: '#E1F1EC',
  },
  {
    id: 'theme-skyline',
    slot: 'theme',
    nameEn: 'Dubai Skyline Suite',
    nameAr: 'جناح أفق دبي',
    descriptionEn: 'Crisp executive slate and teal glass skyline backdrop.',
    descriptionAr: 'خلفية تنفيذية أنيقة بإطلالة زجاجية حديثة.',
    cost: 80,
    icon: 'business-outline',
    accentColor: '#DCEEF5',
  },
  {
    id: 'theme-innovation',
    slot: 'theme',
    nameEn: 'Innovation Lab Loft',
    nameAr: 'مختبر الابتكار',
    descriptionEn: 'Modern lavender-accented creative tech studio.',
    descriptionAr: 'استوديو تقني إبداعي بلمسات بنفسجية عصرية.',
    cost: 140,
    icon: 'sparkles-outline',
    accentColor: '#F0EAFE',
  },
  // Desks
  {
    id: 'desk-starter',
    slot: 'desk',
    nameEn: 'Compact Study Desk',
    nameAr: 'مكتب دراسة مدمج',
    descriptionEn: 'Clean birch-wood desk for everyday planning.',
    descriptionAr: 'مكتب خشبي بسيط للتخطيط اليومي.',
    cost: 0,
    icon: 'desktop-outline',
    accentColor: '#D6B89C',
  },
  {
    id: 'desk-standing',
    slot: 'desk',
    nameEn: 'Smart Standing Desk',
    nameAr: 'مكتب ذكي قابل للرفع',
    descriptionEn: 'Adjustable walnut sit-stand workstation.',
    descriptionAr: 'مكتب جوزي قابل لتعديل الارتفاع للعمل الصحي.',
    cost: 60,
    icon: 'layers-outline',
    accentColor: '#9C7350',
  },
  {
    id: 'desk-executive',
    slot: 'desk',
    nameEn: 'Executive Corner Desk',
    nameAr: 'مكتب تنفيذي واسع',
    descriptionEn: 'Spacious matte-teal architectural desk.',
    descriptionAr: 'مكتب واسع بتصميم هندسي أنيق.',
    cost: 120,
    icon: 'briefcase-outline',
    accentColor: '#12635F',
  },
  // Chairs
  {
    id: 'chair-basic',
    slot: 'chair',
    nameEn: 'Studio Task Chair',
    nameAr: 'كرسي مهام عملي',
    descriptionEn: 'Lightweight fabric chair for daily sessions.',
    descriptionAr: 'كرسي قماشي خفيف للجلسات اليومية.',
    cost: 0,
    icon: 'accessibility-outline',
    accentColor: '#506561',
  },
  {
    id: 'chair-ergonomic',
    slot: 'chair',
    nameEn: 'Ergonomic Mesh Chair',
    nameAr: 'كرسي مريح شبكي',
    descriptionEn: 'Breathable lumbar-support chair for deep work.',
    descriptionAr: 'كرسي بدعم للظهر للعمل لفترات طويلة.',
    cost: 50,
    icon: 'body-outline',
    accentColor: '#104B49',
  },
  // Monitors
  {
    id: 'monitor-laptop',
    slot: 'monitor',
    nameEn: 'Ultrabook Setup',
    nameAr: 'حاسوب محمول أنيق',
    descriptionEn: 'Sleek portable laptop for study and interviews.',
    descriptionAr: 'حاسوب محمول عملي للدراسة والمقابلات.',
    cost: 0,
    icon: 'laptop-outline',
    accentColor: '#172D2B',
  },
  {
    id: 'monitor-ultrawide',
    slot: 'monitor',
    nameEn: 'Ultrawide Pro Display',
    nameAr: 'شاشة عريضة احترافية',
    descriptionEn: 'Crisp curved display for multitasking and code.',
    descriptionAr: 'شاشة منحنية واسعة لتعدد المهام والبرمجة.',
    cost: 90,
    icon: 'tv-outline',
    accentColor: '#7656B5',
  },
  // Lamps
  {
    id: 'lamp-none',
    slot: 'lamp',
    nameEn: 'Natural Daylight',
    nameAr: 'إضاءة طبيعية',
    descriptionEn: 'Simple daylight workspace without a desk lamp.',
    descriptionAr: 'إضاءة نهارية بسيطة بدون مصباح مكتبي.',
    cost: 0,
    icon: 'partly-sunny-outline',
    accentColor: '#E5E7EB',
  },
  {
    id: 'lamp-architect',
    slot: 'lamp',
    nameEn: 'Architect Task Lamp',
    nameAr: 'مصباح مكتب هندسي',
    descriptionEn: 'Warm LED beam for evening focus.',
    descriptionAr: 'إضاءة دافئة للتركيز المسائي.',
    cost: 35,
    icon: 'bulb-outline',
    accentColor: '#D97706',
  },
  // Plants
  {
    id: 'plant-none',
    slot: 'plant',
    nameEn: 'Minimal Surface',
    nameAr: 'سطح بسيط',
    descriptionEn: 'Clean desk corner without greenery.',
    descriptionAr: 'زاوية مكتب هادئة بدون نباتات.',
    cost: 0,
    icon: 'remove-circle-outline',
    accentColor: '#D9E3DE',
  },
  {
    id: 'plant-monstera',
    slot: 'plant',
    nameEn: 'Potted Olive & Sage',
    nameAr: 'نبتة مكتبية خضراء',
    descriptionEn: 'Fresh indoor greenery that brightens the desk.',
    descriptionAr: 'نبتة خضراء تضفي حيوية على مكتبك.',
    cost: 30,
    icon: 'leaf-outline',
    accentColor: '#15803D',
  },
  // Decor
  {
    id: 'decor-none',
    slot: 'decor',
    nameEn: 'Clear Wall',
    nameAr: 'جدار بسيط',
    descriptionEn: 'Uncluttered wall behind your workstation.',
    descriptionAr: 'جدار هادئ خلف مكتبك.',
    cost: 0,
    icon: 'albums-outline',
    accentColor: '#D9E3DE',
  },
  {
    id: 'decor-board',
    slot: 'decor',
    nameEn: 'Career Vision Board',
    nameAr: 'لوحة الرؤية المهنية',
    descriptionEn: 'Framed milestone pinboard for goals and badges.',
    descriptionAr: 'لوحة مؤطرة لأهدافك وإنجازاتك المهنية.',
    cost: 45,
    icon: 'ribbon-outline',
    accentColor: '#7656B5',
  },
];

export const DEFAULT_OFFICE_STATE: OfficeState = {
  themeId: 'theme-oasis',
  ownedItemIds: [
    'theme-oasis',
    'desk-starter',
    'chair-basic',
    'monitor-laptop',
    'lamp-none',
    'plant-none',
    'decor-none',
  ],
  equippedBySlot: {
    theme: 'theme-oasis',
    desk: 'desk-starter',
    chair: 'chair-basic',
    monitor: 'monitor-laptop',
    lamp: 'lamp-none',
    plant: 'plant-none',
    decor: 'decor-none',
  },
};

export const scenarios: readonly Question[] = [
  {
    id: 'handover',
    prompt: [
      'Your shift ends before a client request is resolved. What should you do?',
      'انتهت مناوبتك قبل حل طلب عميل. ما الخطوة المناسبة؟',
    ],
    choices: [
      ['Leave it for someone to discover', 'اترك الطلب حتى يكتشفه زميل'],
      [
        'Hand over the status, owner and next step',
        'سلّم ملخص الحالة وحدد المسؤول والخطوة التالية',
      ],
    ],
    correct: 1,
    explain: [
      'A handover helps the next person act without repeating the investigation.',
      'يساعد التسليم الواضح زميلك على متابعة العمل دون تكرار البحث.',
    ],
  },
  {
    id: 'deadline',
    prompt: [
      'Two colleagues need your help before the same deadline. What comes first?',
      'يحتاج زميلان إلى مساعدتك قبل الموعد نفسه. ماذا تفعل أولاً؟',
    ],
    choices: [
      [
        'Clarify the impact and agree on priorities',
        'وضّح أثر التأخير واتفق على الأولويات',
      ],
      ['Promise both immediate completion', 'عِد كليهما بإنجاز العمل فوراً'],
    ],
    correct: 0,
    explain: [
      'Agreeing on priorities surfaces trade-offs early and lets others plan around them.',
      'يكشف الاتفاق المبكر على الأولويات التعارضات ويساعد الفريق على التخطيط.',
    ],
  },
  {
    id: 'quality',
    prompt: [
      'You find an error in a report just before it is sent. How do you respond?',
      'اكتشفت خطأ في تقرير قبل إرساله. كيف تتصرف؟',
    ],
    choices: [
      [
        'Send it unchanged to stay on schedule',
        'أرسله دون تعديل للالتزام بالموعد',
      ],
      [
        'Flag the error and coordinate a correction',
        'نبّه الفريق إلى الخطأ ونسّق تصحيحه',
      ],
    ],
    correct: 1,
    explain: [
      'Explain what is affected and verify the correction with the report owner.',
      'وضّح الجزء المتأثر وتحقق من التصحيح مع مسؤول التقرير.',
    ],
  },
];

export const questions: readonly Question[] = [
  {
    id: 'portfolio',
    prompt: [
      'Which portfolio entry shows evidence of a skill?',
      'أي عنصر في معرض الأعمال يقدم دليلاً على مهارة؟',
    ],
    choices: [
      [
        'A project with your contribution and outcome',
        'مشروع يوضح مساهمتك والنتيجة',
      ],
      ['A list of adjectives', 'قائمة بالصفات الشخصية'],
    ],
    correct: 0,
    explain: [
      'Work samples make your contribution visible.',
      'توضح نماذج العمل مساهمتك الفعلية.',
    ],
  },
  {
    id: 'interview',
    prompt: [
      'An interviewer asks about teamwork. Which answer is more useful?',
      'يسألك المحاور عن العمل الجماعي. أي إجابة أكثر فائدة؟',
    ],
    choices: [
      ['Everyone likes working with me', 'الجميع يحب العمل معي'],
      [
        'A specific situation, your action and the result',
        'موقف محدد وإجراء اتخذته ونتيجته',
      ],
    ],
    correct: 1,
    explain: [
      'A concrete example helps the interviewer understand how you work.',
      'يساعد المثال المحدد المحاور على فهم أسلوبك في العمل.',
    ],
  },
  {
    id: 'listing',
    prompt: [
      'Where should you confirm an application deadline?',
      'أين تتحقق من موعد إغلاق التقديم؟',
    ],
    choices: [
      ['The current official listing', 'الإعلان الرسمي الحالي'],
      ['An undated screenshot', 'لقطة شاشة غير مؤرخة'],
    ],
    correct: 0,
    explain: [
      'An official listing is the best place to check for changes before applying.',
      'الإعلان الرسمي هو أفضل مكان للتحقق من التغييرات قبل التقديم.',
    ],
  },
];

export type ActivityState = {
  lab: Record<string, number>;
  quiz: number[];
  best: number | null;
  tasks: WorkspaceTask[];
  playEnergy: number;
  xp: number;
  coins: number;
  rewardHistory: RewardTransaction[];
  awardedActivityIds: string[];
  games: Record<GameId, GameProgress>;
  dailyPlay: DailyPlayState;
  soundEnabled: boolean;
  office: OfficeState;
};

export type Action =
  | { type: 'lab'; id: string; answer: number; nowIso?: string }
  | { type: 'quiz'; index: number; answer: number; nowIso?: string }
  | { type: 'replay' }
  | { type: 'add'; id: string; title: string; category?: TaskCategory }
  | { type: 'toggle' | 'delete'; id: string; nowIso?: string }
  | {
      type: 'awardEnergy';
      activityId: string;
      kind: Exclude<ActivityRewardKind, 'game_win' | 'game_entry' | 'office_purchase'>;
      titleEn: string;
      titleAr: string;
      energyAmount?: number;
      nowIso?: string;
    }
  | {
      type: 'spendEnergy';
      gameId: GameId;
      level: number;
      todayKey: string;
      nowIso?: string;
    }
  | {
      type: 'completeGameLevel';
      gameId: GameId;
      level: number;
      score: number;
      bonusCoins?: number;
      nowIso?: string;
    }
  | {
      type: 'buyOfficeItem';
      itemId: string;
      nowIso?: string;
    }
  | {
      type: 'equipOfficeItem';
      itemId: string;
    }
  | {
      type: 'toggleSound';
    };

const defaultGameProgress = (): GameProgress => ({
  unlockedLevel: 1,
  completedLevels: [],
  bestScores: {},
});

export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const initialActivities = (): ActivityState => ({
  lab: {},
  quiz: [],
  best: null,
  tasks: [],
  playEnergy: 0,
  xp: 0,
  coins: 0,
  rewardHistory: [],
  awardedActivityIds: [],
  games: {
    bubblePop: defaultGameProgress(),
    connectQuest: defaultGameProgress(),
    dashRunner: defaultGameProgress(),
  },
  dailyPlay: {
    date: localDateKey(),
    count: 0,
  },
  soundEnabled: true,
  office: DEFAULT_OFFICE_STATE,
});

function normalizeGameProgress(raw: Partial<GameProgress> | undefined): GameProgress {
  const unlocked =
    typeof raw?.unlockedLevel === 'number' && raw.unlockedLevel >= 1
      ? Math.min(MAX_GAME_LEVEL, Math.floor(raw.unlockedLevel))
      : 1;
  const completed = Array.isArray(raw?.completedLevels)
    ? Array.from(
        new Set(
          raw.completedLevels.filter(
            (lvl): lvl is number =>
              typeof lvl === 'number' && lvl >= 1 && lvl <= MAX_GAME_LEVEL,
          ),
        ),
      ).sort((a, b) => a - b)
    : [];
  const bestScores: Record<number, number> = {};
  if (raw?.bestScores && typeof raw.bestScores === 'object') {
    for (const [k, v] of Object.entries(raw.bestScores)) {
      const levelNum = Number(k);
      if (Number.isInteger(levelNum) && typeof v === 'number' && Number.isFinite(v)) {
        bestScores[levelNum] = v;
      }
    }
  }
  return {
    unlockedLevel: unlocked,
    completedLevels: completed,
    bestScores,
  };
}

export function normalizeActivityState(raw: unknown): ActivityState {
  const base = initialActivities();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ActivityState>;
  const tasks: WorkspaceTask[] = Array.isArray(r.tasks)
    ? r.tasks
        .filter(
          (t): t is WorkspaceTask =>
            Boolean(t) &&
            typeof t.id === 'string' &&
            typeof t.title === 'string' &&
            typeof t.done === 'boolean',
        )
        .map((t) =>
          t.category
            ? { id: t.id, title: t.title, done: t.done, category: t.category }
            : { id: t.id, title: t.title, done: t.done },
        )
    : [];
  const officeRaw = r.office;
  const owned = Array.isArray(officeRaw?.ownedItemIds)
    ? Array.from(
        new Set([
          ...DEFAULT_OFFICE_STATE.ownedItemIds,
          ...officeRaw.ownedItemIds.filter((x): x is string => typeof x === 'string'),
        ]),
      )
    : DEFAULT_OFFICE_STATE.ownedItemIds;
  const equipped: Record<OfficeSlot, string> = {
    ...DEFAULT_OFFICE_STATE.equippedBySlot,
    ...(officeRaw?.equippedBySlot ?? {}),
  };
  const themeId =
    typeof officeRaw?.themeId === 'string' && owned.includes(officeRaw.themeId)
      ? officeRaw.themeId
      : equipped.theme;

  return {
    lab: r.lab && typeof r.lab === 'object' ? { ...r.lab } : {},
    quiz: Array.isArray(r.quiz) ? r.quiz.filter((x) => typeof x === 'number') : [],
    best: typeof r.best === 'number' ? r.best : null,
    tasks,
    playEnergy:
      typeof r.playEnergy === 'number' && r.playEnergy >= 0 ? Math.floor(r.playEnergy) : 0,
    xp: typeof r.xp === 'number' && r.xp >= 0 ? Math.floor(r.xp) : 0,
    coins: typeof r.coins === 'number' && r.coins >= 0 ? Math.floor(r.coins) : 0,
    rewardHistory: Array.isArray(r.rewardHistory) ? r.rewardHistory.slice(0, 50) : [],
    awardedActivityIds: Array.isArray(r.awardedActivityIds)
      ? Array.from(new Set(r.awardedActivityIds.filter((x): x is string => typeof x === 'string')))
      : [],
    games: {
      bubblePop: normalizeGameProgress(r.games?.bubblePop),
      connectQuest: normalizeGameProgress(r.games?.connectQuest),
      dashRunner: normalizeGameProgress(r.games?.dashRunner),
    },
    dailyPlay:
      r.dailyPlay && typeof r.dailyPlay.date === 'string' && typeof r.dailyPlay.count === 'number'
        ? { date: r.dailyPlay.date, count: Math.max(0, Math.floor(r.dailyPlay.count)) }
        : base.dailyPlay,
    soundEnabled: typeof r.soundEnabled === 'boolean' ? r.soundEnabled : true,
    office: {
      themeId,
      ownedItemIds: owned,
      equippedBySlot: { ...equipped, theme: themeId },
    },
  };
}

export const quizScore = (answers: number[]) =>
  questions.reduce(
    (score, q, i) => score + Number(q.correct === answers[i]),
    0,
  );

function appendHistory(
  history: readonly RewardTransaction[],
  tx: RewardTransaction,
): RewardTransaction[] {
  return [tx, ...history].slice(0, 50);
}

function grantActivityReward(
  s: ActivityState,
  params: {
    activityId: string;
    kind: Exclude<ActivityRewardKind, 'game_win' | 'game_entry' | 'office_purchase'>;
    titleEn: string;
    titleAr: string;
    energyAmount?: number;
    nowIso?: string;
  },
): ActivityState {
  if (!params.activityId || s.awardedActivityIds.includes(params.activityId)) {
    return s;
  }
  const energyDelta = Math.max(
    1,
    params.energyAmount ?? PLAY_ENERGY_CONFIG.rewardsByKind[params.kind],
  );
  const tx: RewardTransaction = {
    id: `tx:${params.activityId}`,
    kind: params.kind,
    titleEn: params.titleEn,
    titleAr: params.titleAr,
    energyDelta,
    coinsDelta: 0,
    xpDelta: 10,
    createdAt: params.nowIso ?? new Date().toISOString(),
  };
  return {
    ...s,
    playEnergy: s.playEnergy + energyDelta,
    xp: s.xp + 10,
    awardedActivityIds: [...s.awardedActivityIds, params.activityId],
    rewardHistory: appendHistory(s.rewardHistory, tx),
  };
}

export function canStartGameSession(
  s: ActivityState,
  gameId: GameId,
  level: number,
  todayKey = localDateKey(),
): { readonly allowed: boolean; readonly reason?: 'locked' | 'no_energy' | 'daily_limit' } {
  const prog = s.games[gameId];
  if (!prog || level < 1 || level > prog.unlockedLevel || level > MAX_GAME_LEVEL) {
    return { allowed: false, reason: 'locked' };
  }
  const todayCount = s.dailyPlay.date === todayKey ? s.dailyPlay.count : 0;
  if (todayCount >= PLAY_ENERGY_CONFIG.dailyGameLimit) {
    return { allowed: false, reason: 'daily_limit' };
  }
  if (s.playEnergy < PLAY_ENERGY_CONFIG.gameEntryCost) {
    return { allowed: false, reason: 'no_energy' };
  }
  return { allowed: true };
}

export function computeLevelReward(
  level: number,
  bonusCoins = 0,
): { readonly coins: number; readonly xp: number } {
  const safeLevel = Math.max(1, Math.min(MAX_GAME_LEVEL, Math.floor(level)));
  const coins =
    PLAY_ENERGY_CONFIG.gameLevelCompletion.baseCoins +
    (safeLevel - 1) * PLAY_ENERGY_CONFIG.gameLevelCompletion.coinsPerLevelStep +
    Math.max(0, Math.floor(bonusCoins));
  const xp =
    PLAY_ENERGY_CONFIG.gameLevelCompletion.baseXp +
    (safeLevel - 1) * PLAY_ENERGY_CONFIG.gameLevelCompletion.xpPerLevelStep;
  return { coins, xp };
}

export function updateActivity(s: ActivityState, a: Action): ActivityState {
  if (a.type === 'lab') {
    const q = scenarios.find((item) => item.id === a.id);
    if (!q?.choices[a.answer]) return s;
    const next: ActivityState = { ...s, lab: { ...s.lab, [a.id]: a.answer } };
    return grantActivityReward(next, {
      activityId: `lab:${a.id}`,
      kind: 'workplace_lab',
      titleEn: 'Workplace Lab scenario',
      titleAr: 'موقف في مختبر بيئة العمل',
      nowIso: a.nowIso,
    });
  }

  if (a.type === 'quiz') {
    if (a.index !== s.quiz.length || !questions[a.index]?.choices[a.answer]) {
      return s;
    }
    const quiz = [...s.quiz, a.answer];
    const finished = quiz.length === questions.length;
    const next: ActivityState = {
      ...s,
      quiz,
      best: finished ? Math.max(s.best ?? 0, quizScore(quiz)) : s.best,
    };
    if (!finished) return next;
    return grantActivityReward(next, {
      activityId: 'career_play:first_round',
      kind: 'career_play',
      titleEn: 'Career Play round completed',
      titleAr: 'إكمال جولة تحديات المسار',
      nowIso: a.nowIso,
    });
  }

  if (a.type === 'replay') {
    return s.quiz.length === questions.length ? { ...s, quiz: [] } : s;
  }

  if (a.type === 'add') {
    const title = a.title.trim();
    if (!title || s.tasks.some((t) => t.id === a.id)) return s;
    const task: WorkspaceTask = a.category
      ? { id: a.id, title, done: false, category: a.category }
      : { id: a.id, title, done: false };
    return { ...s, tasks: [...s.tasks, task] };
  }

  if (a.type === 'delete') {
    return { ...s, tasks: s.tasks.filter((t) => t.id !== a.id) };
  }

  if (a.type === 'toggle') {
    const target = s.tasks.find((t) => t.id === a.id);
    if (!target) return s;
    const toggledDone = !target.done;
    const next: ActivityState = {
      ...s,
      tasks: s.tasks.map((t) => (t.id === a.id ? { ...t, done: toggledDone } : t)),
    };
    if (!toggledDone) return next;
    return grantActivityReward(next, {
      activityId: `task:${a.id}`,
      kind: 'virtual_task',
      titleEn: `Task completed: ${target.title}`,
      titleAr: `إنجاز مهمة: ${target.title}`,
      nowIso: a.nowIso,
    });
  }

  if (a.type === 'awardEnergy') {
    return grantActivityReward(s, a);
  }

  if (a.type === 'spendEnergy') {
    const check = canStartGameSession(s, a.gameId, a.level, a.todayKey);
    if (!check.allowed) return s;
    const todayCount = s.dailyPlay.date === a.todayKey ? s.dailyPlay.count : 0;
    const tx: RewardTransaction = {
      id: `entry:${a.gameId}:${a.level}:${a.nowIso ?? Date.now()}`,
      kind: 'game_entry',
      titleEn: `Started ${a.gameId} · Level ${a.level}`,
      titleAr: `بدء ${a.gameId} · المستوى ${a.level}`,
      energyDelta: -PLAY_ENERGY_CONFIG.gameEntryCost,
      coinsDelta: 0,
      xpDelta: 0,
      createdAt: a.nowIso ?? new Date().toISOString(),
    };
    return {
      ...s,
      playEnergy: Math.max(0, s.playEnergy - PLAY_ENERGY_CONFIG.gameEntryCost),
      dailyPlay: { date: a.todayKey, count: todayCount + 1 },
      rewardHistory: appendHistory(s.rewardHistory, tx),
    };
  }

  if (a.type === 'completeGameLevel') {
    const prog = s.games[a.gameId];
    if (!prog || a.level < 1 || a.level > prog.unlockedLevel || a.level > MAX_GAME_LEVEL) {
      return s;
    }
    const firstTime = !prog.completedLevels.includes(a.level);
    const reward = computeLevelReward(a.level, a.bonusCoins ?? 0);
    // Replay wins still give a fair smaller reward (40% coins/XP) to keep progression balanced
    const coinsEarned = firstTime ? reward.coins : Math.max(10, Math.round(reward.coins * 0.4));
    const xpEarned = firstTime ? reward.xp : Math.max(15, Math.round(reward.xp * 0.4));
    const nextUnlocked =
      a.level === prog.unlockedLevel && prog.unlockedLevel < MAX_GAME_LEVEL
        ? prog.unlockedLevel + 1
        : prog.unlockedLevel;
    const completedLevels = firstTime
      ? [...prog.completedLevels, a.level].sort((x, y) => x - y)
      : prog.completedLevels;
    const prevBest = prog.bestScores[a.level] ?? 0;
    const tx: RewardTransaction = {
      id: `win:${a.gameId}:${a.level}:${a.nowIso ?? Date.now()}`,
      kind: 'game_win',
      titleEn: `Cleared ${a.gameId} Level ${a.level}`,
      titleAr: `إتمام ${a.gameId} المستوى ${a.level}`,
      energyDelta: 0,
      coinsDelta: coinsEarned,
      xpDelta: xpEarned,
      createdAt: a.nowIso ?? new Date().toISOString(),
    };
    return {
      ...s,
      coins: s.coins + coinsEarned,
      xp: s.xp + xpEarned,
      games: {
        ...s.games,
        [a.gameId]: {
          unlockedLevel: nextUnlocked,
          completedLevels,
          bestScores: {
            ...prog.bestScores,
            [a.level]: Math.max(prevBest, a.score),
          },
        },
      },
      rewardHistory: appendHistory(s.rewardHistory, tx),
    };
  }

  if (a.type === 'buyOfficeItem') {
    const item = OFFICE_CATALOG.find((entry) => entry.id === a.itemId);
    if (!item || s.office.ownedItemIds.includes(item.id) || s.coins < item.cost) {
      return s;
    }
    const nextOwned = [...s.office.ownedItemIds, item.id];
    const nextEquipped = { ...s.office.equippedBySlot, [item.slot]: item.id };
    const tx: RewardTransaction = {
      id: `office:${item.id}:${a.nowIso ?? Date.now()}`,
      kind: 'office_purchase',
      titleEn: `Unlocked ${item.nameEn}`,
      titleAr: `فتح ${item.nameAr}`,
      energyDelta: 0,
      coinsDelta: -item.cost,
      xpDelta: 15,
      createdAt: a.nowIso ?? new Date().toISOString(),
    };
    return {
      ...s,
      coins: Math.max(0, s.coins - item.cost),
      xp: s.xp + 15,
      office: {
        themeId: item.slot === 'theme' ? item.id : s.office.themeId,
        ownedItemIds: nextOwned,
        equippedBySlot: nextEquipped,
      },
      rewardHistory: appendHistory(s.rewardHistory, tx),
    };
  }

  if (a.type === 'equipOfficeItem') {
    const item = OFFICE_CATALOG.find((entry) => entry.id === a.itemId);
    if (!item || !s.office.ownedItemIds.includes(item.id)) {
      return s;
    }
    return {
      ...s,
      office: {
        ...s.office,
        themeId: item.slot === 'theme' ? item.id : s.office.themeId,
        equippedBySlot: { ...s.office.equippedBySlot, [item.slot]: item.id },
      },
    };
  }

  if (a.type === 'toggleSound') {
    return { ...s, soundEnabled: !s.soundEnabled };
  }

  return s;
}

export const earnedBadges = (s: ActivityState) => [
  scenarios.every((q) => s.lab[q.id] !== undefined),
  s.best !== null,
  s.best === questions.length,
];

export function computeAchievementBadges(s: ActivityState): readonly AchievementBadge[] {
  const totalClearedLevels =
    s.games.bubblePop.completedLevels.length +
    s.games.connectQuest.completedLevels.length +
    s.games.dashRunner.completedLevels.length;
  const completedTasks = s.tasks.filter((t) => t.done).length;
  const ownedCustomItems = s.office.ownedItemIds.filter(
    (id) => !DEFAULT_OFFICE_STATE.ownedItemIds.includes(id),
  ).length;

  return [
    {
      id: 'workplace-explorer',
      titleEn: 'Workplace Explorer',
      titleAr: 'مستكشف بيئة العمل',
      descriptionEn: 'Practise all Workplace Lab scenarios.',
      descriptionAr: 'تدرّب على جميع مواقف مختبر بيئة العمل.',
      icon: 'briefcase-outline',
      earned: scenarios.every((q) => s.lab[q.id] !== undefined),
      category: 'practice',
    },
    {
      id: 'career-player',
      titleEn: 'Career Player',
      titleAr: 'مشارك في التحديات',
      descriptionEn: 'Finish one Career Play round.',
      descriptionAr: 'أكمل جولة واحدة في تحديات المسار.',
      icon: 'game-controller-outline',
      earned: s.best !== null,
      category: 'practice',
    },
    {
      id: 'perfect-round',
      titleEn: 'Perfect Round',
      titleAr: 'جولة متكاملة',
      descriptionEn: 'Answer every question correctly in Career Play.',
      descriptionAr: 'أجب عن جميع الأسئلة بشكل صحيح في تحديات المسار.',
      icon: 'ribbon-outline',
      earned: s.best === questions.length,
      category: 'practice',
    },
    {
      id: 'first-arcade-win',
      titleEn: 'Game Zone Starter',
      titleAr: 'بداية ساحة الألعاب',
      descriptionEn: 'Complete your first level in any Game Zone game.',
      descriptionAr: 'أكمل مستواك الأول في أي لعبة بساحة الألعاب.',
      icon: 'trophy-outline',
      earned: totalClearedLevels >= 1,
      category: 'games',
    },
    {
      id: 'ten-levels-cleared',
      titleEn: 'Consistent Challenger',
      titleAr: 'متحدٍّ مثابر',
      descriptionEn: 'Complete 10 levels across Bubble Pop, Connect Quest, and Dash Runner.',
      descriptionAr: 'أكمل 10 مستويات عبر الألعاب الثلاث.',
      icon: 'flame-outline',
      earned: totalClearedLevels >= 10,
      category: 'games',
    },
    {
      id: 'all-three-games',
      titleEn: 'All-Rounder',
      titleAr: 'لاعب شامل',
      descriptionEn: 'Clear at least 1 level in all 3 games.',
      descriptionAr: 'أكمل مستوى واحداً على الأقل في كل من الألعاب الثلاث.',
      icon: 'sparkles-outline',
      earned:
        s.games.bubblePop.completedLevels.length >= 1 &&
        s.games.connectQuest.completedLevels.length >= 1 &&
        s.games.dashRunner.completedLevels.length >= 1,
      category: 'games',
    },
    {
      id: 'office-planner',
      titleEn: 'Task Achiever',
      titleAr: 'منجز المهام',
      descriptionEn: 'Complete 3 tasks in your Virtual Workplace.',
      descriptionAr: 'أكمل 3 مهام في مساحة عملك الافتراضية.',
      icon: 'checkmark-done-outline',
      earned: completedTasks >= 3,
      category: 'workplace',
    },
    {
      id: 'office-designer',
      titleEn: 'Workspace Designer',
      titleAr: 'مصمم المكتب',
      descriptionEn: 'Unlock your first custom office item with Masari coins.',
      descriptionAr: 'افتح أول عنصر مخصص لمكتبك بعملات مساري.',
      icon: 'desktop-outline',
      earned: ownedCustomItems >= 1,
      category: 'workplace',
    },
  ];
}

export function activityRepository(storage: {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
}) {
  const pending = new Map<string, Promise<unknown>>();
  async function load(owner: string): Promise<ActivityState> {
    if (!owner) throw new Error('Missing account');
    const value = await storage.getItem(
      'masari.practice.v1.' + encodeURIComponent(owner),
    );
    return value ? normalizeActivityState(JSON.parse(value)) : initialActivities();
  }
  return {
    load,
    save(owner: string, action: Action) {
      const write = (pending.get(owner) ?? Promise.resolve())
        .catch(() => {})
        .then(async () => {
          const s = updateActivity(await load(owner), action);
          await storage.setItem(
            'masari.practice.v1.' + encodeURIComponent(owner),
            JSON.stringify(s),
          );
          return s;
        });
      pending.set(owner, write);
      const cleanup = () => {
        if (pending.get(owner) === write) pending.delete(owner);
      };
      void write.then(cleanup, cleanup);
      return write;
    },
  };
}
