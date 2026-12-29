export const DAILY_FEED_INTERVAL = 24 * 60 * 60 * 1000;
const RETRY_BASE = 60 * 1000;
const RETRY_MAX = 60 * 60 * 1000;

export interface FeedRefreshSchedule {
  lastSuccessAt: number | null;
  nextAttemptAt: number;
  failures: number;
}

export function readFeedRefreshSchedule(value: string | null, now: number): FeedRefreshSchedule {
  try {
    const parsed = JSON.parse(value ?? 'null') as FeedRefreshSchedule | null;
    if (parsed && (parsed.lastSuccessAt === null || (Number.isFinite(parsed.lastSuccessAt) && parsed.lastSuccessAt >= 0 && parsed.lastSuccessAt <= now)) &&
      Number.isFinite(parsed.nextAttemptAt) && parsed.nextAttemptAt >= 0 && parsed.nextAttemptAt <= now + DAILY_FEED_INTERVAL &&
      Number.isInteger(parsed.failures) && parsed.failures >= 0 && parsed.failures <= 32) return parsed;
  } catch { /* Unavailable or invalid browser storage must not break the workspace. */ }
  // An already-loaded store has no fetch timestamp. Do not invent one or repeat its initial request.
  return { lastSuccessAt: null, nextAttemptAt: now + DAILY_FEED_INTERVAL, failures: 0 };
}

export function feedRefreshSucceeded(now: number): FeedRefreshSchedule {
  return { lastSuccessAt: now, nextAttemptAt: now + DAILY_FEED_INTERVAL, failures: 0 };
}

export function feedRefreshFailed(previous: FeedRefreshSchedule, now: number): FeedRefreshSchedule {
  const failures = Math.min(previous.failures + 1, 32);
  return { ...previous, failures, nextAttemptAt: now + Math.min(RETRY_BASE * 2 ** (failures - 1), RETRY_MAX) };
}

export interface FeedSnapshot {
  ownerUid: string | null;
  hasLoadedDashboard: boolean;
  loadingDashboard: boolean;
  refreshingDashboard: boolean;
  loadingRecommendations: boolean;
  loadingOpportunities: boolean;
  recommendedOpportunities: readonly unknown[];
  opportunities: readonly unknown[];
  savedOpportunities: readonly unknown[];
  pendingBookmarkIds: readonly string[];
  bookmarkError: string | null;
  research: unknown;
  recError: string | null;
  oppError: string | null;
}

export function isFeedRefreshCommit(previous: FeedSnapshot, next: FeedSnapshot): boolean {
  // Store feed responses replace both lists. Saved-item updates also replace them,
  // but change savedOpportunities; dismissals change research. Neither is a fetch.
  return next.ownerUid === previous.ownerUid && next.ownerUid !== null &&
    next.recommendedOpportunities !== previous.recommendedOpportunities && next.opportunities !== previous.opportunities &&
    !next.loadingRecommendations && !next.loadingOpportunities && next.recError === null && next.oppError === null &&
    next.savedOpportunities === previous.savedOpportunities && next.pendingBookmarkIds === previous.pendingBookmarkIds &&
    next.bookmarkError === previous.bookmarkError && next.research === previous.research;
}

interface FeedRefreshEnvironment {
  owner: string;
  now: () => number;
  isActive: () => boolean;
  isVisible: () => boolean;
  getSnapshot: () => FeedSnapshot;
  subscribe: (listener: (next: FeedSnapshot, previous: FeedSnapshot) => void) => () => void;
  read: () => FeedRefreshSchedule;
  write: (schedule: FeedRefreshSchedule) => void;
  refresh: () => Promise<void>;
  exclusive: (work: () => Promise<void>) => Promise<boolean>;
  setTimer: (work: () => void, delay: number) => unknown;
  clearTimer: (timer: unknown) => void;
  onSuccess: (at: number) => void;
}

/** Observe committed store results, never a resolved refresh promise (the store catches API errors). */
export function startDailyFeedRefresh(env: FeedRefreshEnvironment) {
  let disposed = false;
  let pending = false;
  let timer: unknown;
  let outcome = 0;
  let lockRetryAt = 0;
  let matchedOwner = env.getSnapshot().ownerUid === env.owner;
  const active = () => !disposed && env.isActive() && env.getSnapshot().ownerUid === env.owner;
  const available = () => {
    const state = env.getSnapshot();
    return active() && env.isVisible() && state.hasLoadedDashboard && !state.loadingDashboard &&
      !state.refreshingDashboard && !state.loadingRecommendations && !state.loadingOpportunities;
  };
  const clear = () => {
    if (timer !== undefined) env.clearTimer(timer);
    timer = undefined;
  };
  const fail = () => {
    outcome++;
    env.write(feedRefreshFailed(env.read(), env.now()));
  };
  const wake = () => {
    clear();
    if (pending || !available()) return;
    const delay = Math.max(0, env.read().nextAttemptAt - env.now(), lockRetryAt - env.now());
    timer = env.setTimer(() => { timer = undefined; void run(); }, delay);
  };
  const run = async () => {
    if (!available() || pending) return;
    pending = true;
    try {
      const acquired = await env.exclusive(async () => {
        // Visibility, owner and shared timestamps can change while waiting for a browser lock.
        if (!available() || env.read().nextAttemptAt > env.now()) return;
        const before = outcome;
        try { await env.refresh(); }
        finally {
          if (active() && before === outcome) fail();
        }
      });
      if (!acquired) lockRetryAt = env.now() + RETRY_BASE;
    } catch {
      if (active()) lockRetryAt = env.now() + RETRY_BASE;
    } finally {
      pending = false;
      wake();
    }
  };
  const unsubscribe = env.subscribe((next, previous) => {
    if (next.ownerUid !== env.owner) {
      if (matchedOwner) disposed = true;
      clear();
      return;
    }
    matchedOwner = true;
    if (!active()) return;
    if (isFeedRefreshCommit(previous, next)) {
      outcome++;
      const at = env.now();
      env.write(feedRefreshSucceeded(at));
      env.onSuccess(at);
    } else if (next.recError !== null && (
      next.recError !== previous.recError ||
      (previous.loadingRecommendations && !next.loadingRecommendations) ||
      (!pending && previous.refreshingDashboard && !next.refreshingDashboard)
    )) fail();
    wake();
  });
  // Attaching after a failed initial load must retry, not wait a day or claim success.
  if (active() && env.getSnapshot().hasLoadedDashboard && env.getSnapshot().recError !== null && env.read().failures === 0) fail();
  wake();
  return {
    wake,
    dispose() { disposed = true; clear(); unsubscribe(); },
  };
}
