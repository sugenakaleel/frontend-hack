import type { Week } from '@/services/learningApi';

export function taskProgress(weeks: readonly Week[]) {
  const tasks = weeks.flatMap((week) => week.tasks);
  return {
    completed: tasks.filter((task) => task.status === 'completed').length,
    total: tasks.length,
  };
}

export function topicTaskProgress(weeks: readonly Week[], topicId: string) {
  const tasks = weeks
    .flatMap((week) => week.tasks)
    .filter((task) => task.topic_id === topicId);
  return {
    completed: tasks.filter((task) => task.status === 'completed').length,
    total: tasks.length,
  };
}
