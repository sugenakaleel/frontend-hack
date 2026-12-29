import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAILY_FEED_INTERVAL, readFeedRefreshSchedule, feedRefreshSucceeded, feedRefreshFailed, isFeedRefreshCommit, startDailyFeedRefresh, type FeedSnapshot } from '../features/web/dailyFeedRefresh.ts';

const snapshot = (): FeedSnapshot => ({ ownerUid: 'a', hasLoadedDashboard: true, loadingDashboard: false, refreshingDashboard: false, loadingRecommendations: false, loadingOpportunities: false, recommendedOpportunities: [], opportunities: [], savedOpportunities: [], pendingBookmarkIds: [], bookmarkError: null, research: {}, recError: null, oppError: null });
test('daily scheduling rejects invalid clocks, backs off failures and resets after success', () => {
  const fresh = readFeedRefreshSchedule(null, 1000);
  assert.equal(fresh.lastSuccessAt, null);
  assert.equal(fresh.nextAttemptAt, 1000 + DAILY_FEED_INTERVAL);
  const failed = feedRefreshFailed(fresh, 1000);
  assert.equal(failed.nextAttemptAt, 61000);
  assert.equal(feedRefreshFailed(failed, 1000).nextAttemptAt, 121000);
  assert.deepEqual(feedRefreshSucceeded(5000), { lastSuccessAt: 5000, nextAttemptAt: 5000 + DAILY_FEED_INTERVAL, failures: 0 });
  assert.equal(readFeedRefreshSchedule(JSON.stringify({ lastSuccessAt: 2000, nextAttemptAt: 3000, failures: 0 }), 1000).lastSuccessAt, null);
});
test('only feed fetches count as refreshes, not bookmarks, dismissals or another owner', () => {
  const before = snapshot();
  const fetched = { ...before, recommendedOpportunities: [{}], opportunities: [{}] };
  assert.equal(isFeedRefreshCommit(before, fetched), true);
  assert.equal(isFeedRefreshCommit(before, { ...fetched, savedOpportunities: [{}] }), false);
  assert.equal(isFeedRefreshCommit(before, { ...fetched, research: {} }), false);
  assert.equal(isFeedRefreshCommit(before, { ...fetched, ownerUid: 'b' }), false);
});
test('stale foreground refresh runs once, records failure, and stops after disposal', async () => {
  let state = snapshot(), visible = false, refreshes = 0;
  let schedule = feedRefreshSucceeded(0);
  let timer: (() => void) | undefined;
  let listener!: (next: FeedSnapshot, previous: FeedSnapshot) => void;
  const controller = startDailyFeedRefresh({ owner: 'a', now: () => DAILY_FEED_INTERVAL, isActive: () => true, isVisible: () => visible,
    getSnapshot: () => state, subscribe: fn => { listener = fn; return () => {}; }, read: () => schedule, write: value => { schedule = value; },
    refresh: async () => { refreshes++; const previous = state; state = { ...state, recError: 'offline' }; listener(state, previous); },
    exclusive: async work => { await work(); return true; }, setTimer: work => { timer = work; return 1; }, clearTimer: () => { timer = undefined; }, onSuccess() {} });
  assert.equal(timer, undefined);
  visible = true; controller.wake(); const callback = timer as (() => void) | undefined; assert.ok(callback); callback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(refreshes, 1); assert.equal(schedule.failures, 1); assert.equal(schedule.lastSuccessAt, 0);
  controller.dispose(); assert.equal(timer, undefined);
});
