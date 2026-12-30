import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  activityRepository,
  canStartGameSession,
  computeAchievementBadges,
  earnedBadges,
  initialActivities,
  localDateKey,
  MAX_GAME_LEVEL,
  PLAY_ENERGY_CONFIG,
  questions,
  scenarios,
  updateActivity,
} from '../features/home/careerActivities.ts';
import {
  getBubblePopLevel,
  getConnectQuestLevel,
  getDashRunnerStage,
} from '../features/home/games/gameLevels.ts';

test('one answer per quiz step; badges survive replay and require completed practice', () => {
  let state = initialActivities();
  for (const q of scenarios) {
    state = updateActivity(state, { type: 'lab', id: q.id, answer: 0 });
  }
  assert.deepEqual(earnedBadges(state), [true, false, false]);
  for (const [index, q] of questions.entries()) {
    const action = { type: 'quiz', index, answer: q.correct } as const;
    state = updateActivity(state, action);
    assert.equal(updateActivity(state, action), state);
  }
  state = updateActivity(state, { type: 'replay' });
  assert.equal(state.quiz.length, 0);
  assert.deepEqual(earnedBadges(state), [true, true, true]);
});

test('concurrent task changes persist in order, remain local to the owner and can be removed', async () => {
  const data = new Map<string, string>();
  const repo = activityRepository({
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
  });
  await Promise.all([
    repo.save('a', { type: 'add', id: '1', title: ' Plan ' }),
    repo.save('a', { type: 'toggle', id: '1' }),
  ]);
  assert.deepEqual((await repo.load('a')).tasks, [
    { id: '1', title: 'Plan', done: true },
  ]);
  assert.equal((await repo.load('b')).tasks.length, 0);
  assert.equal((await repo.save('a', { type: 'delete', id: '1' })).tasks.length, 0);
});

test('Play Energy rewards are deduplicated, never negative, and unlock 30-level game progression + office items', async () => {
  const data = new Map<string, string>();
  // Seed legacy saved JSON without new fields to verify backward compatibility
  data.set(
    'masari.practice.v1.student1',
    JSON.stringify({
      lab: {},
      quiz: [],
      best: null,
      tasks: [{ id: 'legacy-1', title: 'Legacy task', done: false }],
    }),
  );

  const repo = activityRepository({
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
  });

  let state = await repo.load('student1');
  assert.equal(state.playEnergy, 0);
  assert.equal(state.coins, 0);
  assert.equal(state.games.bubblePop.unlockedLevel, 1);

  // Cannot start game with 0 Play Energy
  const today = localDateKey();
  assert.deepEqual(canStartGameSession(state, 'bubblePop', 1, today), {
    allowed: false,
    reason: 'no_energy',
  });

  // Complete a small Virtual Workplace task -> +1 Play Energy, no duplicate on untoggle/re-toggle
  state = await repo.save('student1', { type: 'toggle', id: 'legacy-1' });
  assert.equal(state.playEnergy, PLAY_ENERGY_CONFIG.rewardsByKind.virtual_task);
  state = await repo.save('student1', { type: 'toggle', id: 'legacy-1' });
  state = await repo.save('student1', { type: 'toggle', id: 'legacy-1' });
  assert.equal(state.playEnergy, PLAY_ENERGY_CONFIG.rewardsByKind.virtual_task);

  // Award mock interview energy once (deduplicated)
  state = await repo.save('student1', {
    type: 'awardEnergy',
    activityId: 'interview:s-1',
    kind: 'mock_interview',
    titleEn: 'Mock interview',
    titleAr: 'مقابلة تجريبية',
  });
  state = await repo.save('student1', {
    type: 'awardEnergy',
    activityId: 'interview:s-1',
    kind: 'mock_interview',
    titleEn: 'Mock interview',
    titleAr: 'مقابلة تجريبية',
  });
  assert.equal(
    state.playEnergy,
    PLAY_ENERGY_CONFIG.rewardsByKind.virtual_task +
      PLAY_ENERGY_CONFIG.rewardsByKind.mock_interview,
  );

  // Spend 1 Energy to start Bubble Pop Level 1, then complete Level 1
  state = await repo.save('student1', {
    type: 'spendEnergy',
    gameId: 'bubblePop',
    level: 1,
    todayKey: today,
  });
  assert.equal(state.playEnergy, 3);
  state = await repo.save('student1', {
    type: 'completeGameLevel',
    gameId: 'bubblePop',
    level: 1,
    score: 320,
    bonusCoins: 10,
  });
  assert.equal(state.games.bubblePop.unlockedLevel, 2);
  assert.deepEqual(state.games.bubblePop.completedLevels, [1]);
  assert.ok(state.coins >= 35);
  assert.ok(state.xp >= 40);

  // Buy & equip an office item (plant-monstera costs 30 coins)
  const coinsBefore = state.coins;
  state = await repo.save('student1', {
    type: 'buyOfficeItem',
    itemId: 'plant-monstera',
  });
  assert.equal(state.coins, coinsBefore - 30);
  assert.equal(state.office.equippedBySlot.plant, 'plant-monstera');

  // Cannot buy expensive item without enough coins
  const coinsAfterPlant = state.coins;
  state = await repo.save('student1', {
    type: 'buyOfficeItem',
    itemId: 'theme-innovation',
  });
  assert.equal(state.coins, coinsAfterPlant);

  // Verify persistence across repository reload & achievement badges
  const reloaded = await repo.load('student1');
  assert.equal(reloaded.coins, coinsAfterPlant);
  assert.equal(reloaded.games.bubblePop.unlockedLevel, 2);
  const badges = computeAchievementBadges(reloaded);
  assert.equal(badges.find((b) => b.id === 'first-arcade-win')?.earned, true);
  assert.equal(badges.find((b) => b.id === 'office-designer')?.earned, true);
});

test('all three games provide 30 valid progressive levels/stages with valid blocked cells', () => {
  for (let lvl = 1; lvl <= MAX_GAME_LEVEL; lvl++) {
    const bp = getBubblePopLevel(lvl);
    assert.equal(bp.level, lvl);
    assert.ok(bp.targetPops >= 10);

    const cq = getConnectQuestLevel(lvl);
    assert.equal(cq.level, lvl);
    assert.ok(cq.size >= 4 && cq.size <= 7);
    assert.ok(cq.pairs.length >= 3);
    const blockedKeys = new Set(cq.blocked.map(([r, c]) => `${r}:${c}`));
    const endpointKeys = new Set<string>();
    for (const pair of cq.pairs) {
      const sk = `${pair.start[0]}:${pair.start[1]}`;
      const ek = `${pair.end[0]}:${pair.end[1]}`;
      assert.equal(blockedKeys.has(sk), false);
      assert.equal(blockedKeys.has(ek), false);
      assert.notEqual(sk, ek);
      assert.equal(endpointKeys.has(sk), false);
      assert.equal(endpointKeys.has(ek), false);
      endpointKeys.add(sk);
      endpointKeys.add(ek);
    }

    const dr = getDashRunnerStage(lvl);
    assert.equal(dr.stage, lvl);
    assert.ok(dr.targetDistance > 180);
  }
});
