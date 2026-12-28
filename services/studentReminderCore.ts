export const DAY = 86_400_000;
export const intervals = [1, 3, 7, 14, 30, 60] as const;
export const reminderPrefix = 'masari.student.v1:';
export type Lead = 0 | 1 | 3 | 7;
type Review = { step: number; at: number };
export type Plan = { lead: Lead; reviewAlerts: boolean; deadlines: Record<string, number>; reviews: Record<string, Review> };
export type Alarm = { id: string; at: number; kind: 'review' | 'deadline'; language: string };
export type Scheduled = { id: string; at: number; language: string };
export interface ReminderIO {
  load(owner: string): Promise<Plan | null>;
  save(owner: string, plan: Plan): Promise<void>;
  permission(prompt: boolean): Promise<boolean>;
  pending(): Promise<Scheduled[]>;
  presented(): Promise<string[]>;
  cancel(id: string): Promise<void>;
  dismiss(id: string): Promise<void>;
  schedule(alarm: Alarm): Promise<void>;
  language(): string;
  now(): number;
}
export type NotificationIO = Pick<ReminderIO, 'permission' | 'pending' | 'presented' | 'cancel' | 'dismiss' | 'schedule'> & {
  // Browser permission prompts must run inside the initiating user gesture.
  requestOnGesture?: () => Promise<boolean>;
};
const empty = (): Plan => ({ lead: 0, reviewAlerts: false, deadlines: {}, reviews: {} });
export const reviewKey = (journey: string, topic: string) => JSON.stringify([journey, topic]);
export const ownerPrefix = (owner: string) => `${reminderPrefix}${encodeURIComponent(owner)}:`;

export function reminderMessage({ language, kind }: Pick<Alarm, 'kind' | 'language'>) {
  const ar = language === 'ar';
  const body = kind === 'review' ? (ar ? 'حان موعد مراجعة درس.' : 'A lesson is ready to review.') : (ar ? 'اقترب موعد التقديم لفرصة محفوظة.' : 'A saved opportunity deadline is approaching.');
  return { title: ar ? 'تذكير دراسي' : 'Student reminder', body };
}

// Date-only UAE deadlines are reminded at 09:00 Gulf Standard Time; timed deadlines retain their offset.
export function deadlineTime(value?: string | null): number | null {
  if (!value || !/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/.test(value)) return null;
  const calendar = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(+calendar) || calendar.toISOString().slice(0, 10) !== value.slice(0, 10)) return null;
  const time = Date.parse(value.length === 10 ? `${value}T09:00:00+04:00` : value);
  return Number.isFinite(time) ? time : null;
}

export class StudentReminders {
  private io: ReminderIO & NotificationIO;
  private epoch = 0;
  private tail: Promise<void> = Promise.resolve();
  private listeners = new Set<() => void>();
  private state = { owner: undefined as string | null | undefined, ready: false, plan: empty(), allowed: false, failed: false, deadlineOffline: false };
  constructor(io: ReminderIO & NotificationIO) { this.io = io; }
  deliveryFailed() { this.publish({ failed: true }); }
  snapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(patch: Partial<typeof this.state>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }
  private enqueue(job: (live: () => boolean) => Promise<void>) {
    const epoch = this.epoch;
    const live = () => epoch === this.epoch;
    const result = this.tail.then(async () => {
      if (!live()) return;
      try { await job(live); } catch { if (live()) this.publish({ failed: true }); }
    });
    this.tail = result;
    return result;
  }
  bind(owner: string | null) {
    if (owner === this.state.owner) return this.tail;
    this.epoch++;
    this.publish({ owner, ready: false, plan: empty(), allowed: false, failed: false, deadlineOffline: false });
    return this.refresh();
  }
  refresh() {
    return this.enqueue(async live => {
      const { owner, ready } = this.state;
      const prefix = owner ? ownerPrefix(owner) : null;
      const stale = (id: string) => id.startsWith(reminderPrefix) && !(prefix && id.startsWith(prefix));
      for (const item of await this.io.pending()) if (stale(item.id)) await this.io.cancel(item.id);
      for (const id of await this.io.presented()) if (stale(id)) await this.io.dismiss(id);
      if (!owner || !live()) return;
      if (!ready) {
        const plan = await this.io.load(owner);
        if (!live()) return;
        this.publish({ ready: true, plan: plan ?? empty() });
      }
      await this.reconcile(owner, live);
    });
  }
  private change(owner: string, update: (plan: Plan) => Plan, prompt = false) {
    if (!owner || this.state.owner !== owner) return Promise.resolve();
    const gesture = prompt && this.state.ready ? this.io.requestOnGesture?.().catch(() => false) : undefined;
    return this.enqueue(async live => {
      if (!this.state.ready) return;
      if (prompt) {
        const allowed = await (gesture ?? this.io.permission(true));
        if (!live()) return;
        this.publish({ allowed });
        if (!allowed) return;
      }
      const plan = update(this.state.plan);
      await this.io.save(owner, plan);
      if (!live()) return;
      this.publish({ plan });
      await this.reconcile(owner, live);
    });
  }
  setLead(owner: string, lead: Lead) { return this.change(owner, p => ({ ...p, lead }), !!lead); }
  reviewAlerts(owner: string, enabled: boolean) { return this.change(owner, p => ({ ...p, reviewAlerts: enabled }), enabled); }
  deadlineSyncFailed(owner: string) { if (owner === this.state.owner) this.publish({ deadlineOffline: true }); }
  deadlines(owner: string, dates: Record<string, number>) {
    if (owner === this.state.owner) this.publish({ deadlineOffline: false });
    return this.change(owner, p => ({ ...p, deadlines: dates }));
  }
  review(owner: string, key: string, action: 'start' | 'complete' | 'remove') {
    return this.change(owner, p => {
      const reviews = { ...p.reviews };
      const old = reviews[key];
      if (action === 'remove') delete reviews[key];
      else if (action === 'start' && !old) reviews[key] = { step: 0, at: this.io.now() + DAY };
      else if (action === 'complete' && old && old.at <= this.io.now()) {
        const step = Math.min(old.step + 1, intervals.length - 1);
        reviews[key] = { step, at: this.io.now() + intervals[step]! * DAY };
      }
      return { ...p, reviews };
    });
  }
  private async reconcile(owner: string, live: () => boolean) {
    const { plan } = this.state;
    const allowed = await this.io.permission(false);
    if (!live()) return;
    this.publish({ allowed });
    const prefix = ownerPrefix(owner), language = this.io.language();
    const alarms: Alarm[] = [];
    const add = (kind: Alarm['kind'], key: string, at: number) => {
      if (allowed && at > this.io.now()) alarms.push({ kind, id: `${prefix}${kind}:${encodeURIComponent(key)}`, at, language });
    };
    if (plan.lead) Object.entries(plan.deadlines).forEach(([key, at]) => add('deadline', key, at - plan.lead * DAY));
    if (plan.reviewAlerts) Object.entries(plan.reviews).forEach(([key, r]) => add('review', key, r.at));
    // Keep the nearest alarms within iOS's pending-notification budget. Refill on foreground.
    const wanted = new Map(alarms.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)).slice(0, 60).map(a => [a.id, a]));
    for (const item of await this.io.pending()) {
      if (!live()) return;
      if (!item.id.startsWith(prefix)) continue;
      const next = wanted.get(item.id);
      if (next && next.at === item.at && next.language === item.language) wanted.delete(item.id);
      else await this.io.cancel(item.id);
    }
    for (const alarm of wanted.values()) {
      if (!live()) return;
      await this.io.schedule(alarm);
    }
    if (live()) this.publish({ failed: false });
  }
}
