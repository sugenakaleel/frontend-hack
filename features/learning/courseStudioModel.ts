export const tools = ['notes', 'slides', 'quiz', 'mind_map', 'flashcards', 'video', 'audio_overview', 'infographic', 'comic', 'project', 'coding'] as const;
export const difficulties = ['beginner', 'intermediate', 'advanced'] as const;
export const styles = ['friendly_tutor', 'classroom_teacher', 'technical_instructor', 'exam_prep_teacher', 'practical_workshop_instructor'] as const;
export const durations = [5, 10, 15, 30] as const;
export type Tool = typeof tools[number];
export type Scope = 'course' | 'module' | 'lesson';
export type ToolOptions = {
  request_key: string;
  confirm_cost: boolean;
  language: 'ar' | 'en';
  difficulty?: typeof difficulties[number];
  duration_minutes?: typeof durations[number];
  style?: typeof styles[number];
  question?: string;
  focus_instructions?: string;
  include_practice?: boolean;
  include_examples?: boolean;
  aspect_ratio?: '16:9' | '9:16';
};
export type StudioDraft = {
  scope: Scope; moduleId?: string; lessonId?: string;
  language: ToolOptions['language']; difficulty: typeof difficulties[number];
  duration: typeof durations[number]; style: typeof styles[number];
  focus: string; includePractice: boolean; includeExamples: boolean; aspectRatio: '16:9' | '9:16';
};
export function studioOptions(kind: Tool, draft: StudioDraft, sourceLanguage: ToolOptions['language'], requestKey: string): ToolOptions {
  if (isCurriculumFormat(kind)) return { request_key: requestKey, language: sourceLanguage, confirm_cost: false, include_practice: draft.includePractice };
  return { request_key: requestKey, language: draft.language, confirm_cost: true, difficulty: draft.difficulty,
    duration_minutes: draft.duration, style: draft.style, focus_instructions: draft.focus.trim(),
    ...(kind === 'notes' && { include_examples: draft.includeExamples }),
    ...(kind === 'video' && { aspect_ratio: draft.aspectRatio }),
  };
}
export type Generation = { scope: Scope; scopeId: string; title: string; kind: Tool; options: ToolOptions };
export function studioPath(jid: string, run: Generation) {
  return `/api/v1/study-journeys/${encodeURIComponent(jid)}/studio/${run.scope}/${encodeURIComponent(run.scope === 'course' ? jid : run.scopeId)}/tools/${run.kind}`;
}
export function isCurriculumFormat(kind: Tool) {
  return kind === 'audio_overview' || kind === 'comic' || kind === 'infographic';
}
export function videoPhase(status?: { final_mp4_artifact_id?: string; lecture_status: string; job?: { status: string } | null }) {
  if (status?.final_mp4_artifact_id) return 'ready';
  const state = status?.job?.status ?? status?.lecture_status;
  if (state === 'failed' || state === 'cancelled') return state;
  if (state === 'completed') return 'missing';
  return 'waiting';
}
