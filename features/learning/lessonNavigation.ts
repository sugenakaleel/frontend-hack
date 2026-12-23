import type { Detail, Summary } from '@/services/learningApi';

export type LessonVisit = { jid: string; tid: string };
export const learningHome = { pathname: '/(app)', params: { tab: 'learning' } } as const;
export const overviewRoute = (id: string, panel?: string) => ({
  pathname: '/(app)/learning-journey',
  params: panel ? { id, panel } : { id },
} as const);
export const lessonRoute = (jid: string, tid: string, fromPanel?: string) => ({
  pathname: '/(app)/learning-lesson',
  params: fromPanel ? { jid, tid, fromPanel } : { jid, tid },
} as const);
export function primaryJourney(journeys: Summary[], last?: LessonVisit | null) {
  const active = journeys.filter(j => j.status === 'active');
  return active.find(j => j.journey_id === last?.jid) ?? active.find(j => j.generation_status === 'ready') ?? active[0] ?? journeys[0];
}
export function nextLesson(j: Pick<Detail, 'curriculum' | 'current_week' | 'history' | 'journey_id'>, last?: LessonVisit | null) {
  const topics = j.curriculum?.modules.flatMap(m => m.topics) ?? [];
  const byId = (id?: string) => topics.find(t => t.id === id);
  const visited = last?.jid === j.journey_id ? byId(last.tid) : undefined;
  if (visited) return { topic: visited, action: 'resume' as const };
  const tasks = j.current_week?.tasks ?? [];
  for (const status of ['in_progress', 'planned', 'deferred']) {
    const topic = tasks.filter(t => t.status === status).map(t => byId(t.topic_id)).find(Boolean);
    if (topic) return { topic, action: (status === 'in_progress' ? 'resume' : 'start') as 'resume' | 'start' };
  }
  const completed = new Set([...j.history.flatMap(w => w.tasks), ...tasks].filter(t => t.status === 'completed').map(t => t.topic_id));
  const next = topics.find(t => !completed.has(t.id));
  return next ? { topic: next, action: 'start' as const } : topics[0] ? { topic: topics[0], action: 'review' as const } : undefined;
}
