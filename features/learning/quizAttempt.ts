export type QuizQuestion = { question_id: string; question: string; options?: string[] };
type Attempt = { index: number; answers: Record<string, string> };
type Action = { type: 'answer'; id: string; value: string } | { type: 'previous' } | { type: 'next'; total: number };

export const initialAttempt: Attempt = { index: 0, answers: {} };

export function updateAttempt(state: Attempt, action: Action): Attempt {
  switch (action.type) {
    case 'answer': return { ...state, answers: { ...state.answers, [action.id]: action.value } };
    case 'previous': return { ...state, index: Math.max(0, state.index - 1) };
    case 'next': return { ...state, index: Math.max(0, Math.min(action.total - 1, state.index + 1)) };
  }
}

export function canSubmitAttempt(state: Attempt, questions: QuizQuestion[]) {
  return state.index === questions.length - 1 && questions.every(q => state.answers[q.question_id]?.trim());
}
