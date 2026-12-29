import { useEffect, useRef, useState } from 'react';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import {
  readFeedRefreshSchedule,
  startDailyFeedRefresh,
  type FeedRefreshSchedule,
} from './dailyFeedRefresh';

const PREFIX = 'masari:daily-feed:v1:';
const schedules = new Map<string, FeedRefreshSchedule>();
const running = new Set<string>();
const LEASE_MS = 2 * 60 * 1000;

function readSchedule(key: string) {
  let value: string | null = null;
  try { value = window.localStorage.getItem(key); } catch { /* Private browsing can disable storage. */ }
  const schedule = value === null && schedules.has(key)
    ? schedules.get(key)!
    : readFeedRefreshSchedule(value, Date.now());
  schedules.set(key, schedule);
  return schedule;
}

function writeSchedule(key: string, schedule: FeedRefreshSchedule) {
  schedules.set(key, schedule);
  try { window.localStorage.setItem(key, JSON.stringify(schedule)); } catch { /* Keep this window's timer working without storage. */ }
}

async function withRefreshLock(key: string, work: () => Promise<void>): Promise<boolean> {
  if (running.has(key)) return false;
  running.add(key);
  try {
    if (typeof navigator !== 'undefined' && navigator.locks) {
      return await navigator.locks.request(key, { ifAvailable: true }, async (lock) => {
        if (!lock) return false;
        await work();
        return true;
      });
    }
    // Older browsers use an expiring, renewed lease; crashed windows cannot block refresh forever.
    const leaseKey = `${key}:lease`;
    const token = `${Date.now()}:${Math.random()}`;
    let storageAvailable = true;
    const readLease = (): { token: string; until: number } | null => {
      try { return JSON.parse(window.localStorage.getItem(leaseKey) ?? 'null'); }
      catch { return null; }
    };
    const lease = readLease();
    if (lease && lease.until > Date.now() && lease.until <= Date.now() + LEASE_MS) return false;
    const renew = () => {
      try { window.localStorage.setItem(leaseKey, JSON.stringify({ token, until: Date.now() + LEASE_MS })); }
      catch { storageAvailable = false; }
    };
    renew();
    // Let concurrently visible windows finish claiming before checking ownership.
    await new Promise<void>((resolve) => window.setTimeout(resolve, 50));
    if (storageAvailable && readLease()?.token !== token) return false;
    const heartbeat = window.setInterval(() => {
      if (readLease()?.token === token) renew();
    }, LEASE_MS / 4);
    try { await work(); return true; }
    finally {
      window.clearInterval(heartbeat);
      try { if (readLease()?.token === token) window.localStorage.removeItem(leaseKey); } catch { /* Lease expires on its own. */ }
    }
  } finally { running.delete(key); }
}

/** Browser-only scheduling; immediate profile/CV-triggered store refreshes remain independent. */
export function useDailyFeedRefresh(ownerUid: string | null, fallbackErrorMessage: string) {
  const current = useRef({ ownerUid, fallbackErrorMessage });
  current.current = { ownerUid, fallbackErrorMessage };
  const [refreshed, setRefreshed] = useState<{ owner: string; at: number } | null>(null);

  useEffect(() => {
    if (!ownerUid || typeof window === 'undefined' || typeof document === 'undefined') return;
    const key = `${PREFIX}${encodeURIComponent(ownerUid)}`;
    writeSchedule(key, readSchedule(key));
    const controller = startDailyFeedRefresh({
      owner: ownerUid,
      now: Date.now,
      isActive: () => current.current.ownerUid === ownerUid,
      isVisible: () => document.visibilityState === 'visible',
      getSnapshot: useStudentWorkspaceStore.getState,
      subscribe: useStudentWorkspaceStore.subscribe,
      read: () => readSchedule(key),
      write: (schedule) => writeSchedule(key, schedule),
      refresh: () => useStudentWorkspaceStore.getState().refreshDashboard(ownerUid, current.current.fallbackErrorMessage),
      exclusive: (work) => withRefreshLock(key, work),
      setTimer: (work, delay) => window.setTimeout(work, delay),
      clearTimer: (timer) => window.clearTimeout(timer as number),
      onSuccess: (at) => setRefreshed({ owner: ownerUid, at }),
    });
    const wake = () => controller.wake();
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) wake();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    window.addEventListener('pageshow', wake);
    window.addEventListener('online', wake);
    window.addEventListener('storage', onStorage);
    return () => {
      controller.dispose();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
      window.removeEventListener('pageshow', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('storage', onStorage);
    };
  }, [ownerUid]);

  // Do not present another window's timestamp as proof that this window's data was updated.
  return refreshed?.owner === ownerUid ? refreshed.at : null;
}
