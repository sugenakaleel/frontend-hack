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
  source_lessons?: string[];
  quiz_limit?: 3 | 5 | 10;
  report_format?: 'study_guide' | 'briefing' | 'article';
  audio_length?: 'short' | 'standard' | 'detailed';
  audio_focus?: 'concepts' | 'practice' | 'revision';
  comic_style?: 'editorial' | 'watercolor' | 'kawaii';
  comic_length?: 'short' | 'medium' | 'long';
  comic_sources?: string[];
  question?: string;
  focus_instructions?: string;
  include_practice?: boolean;
  include_examples?: boolean;
  aspect_ratio?: '16:9' | '9:16';
};
export type StudioDraft = {
  scope: Scope; moduleId?: string; lessonId?: string;
  sourceLessons?: string[]; quizLimit?: ToolOptions['quiz_limit'];
  reportFormat?: ToolOptions['report_format']; audioLength?: ToolOptions['audio_length']; audioFocus?: ToolOptions['audio_focus'];
  comicStyle?: ToolOptions['comic_style']; comicLength?: ToolOptions['comic_length']; comicSources?: string[];
  language: ToolOptions['language']; difficulty: typeof difficulties[number];
  duration: typeof durations[number]; style: typeof styles[number];
  focus: string; includePractice: boolean; includeExamples: boolean; aspectRatio: '16:9' | '9:16';
};
export function studioOptions(kind: Tool, draft: StudioDraft, sourceLanguage: ToolOptions['language'], requestKey: string): ToolOptions {
  const sources = draft.sourceLessons ? {source_lessons: draft.sourceLessons} : {};
  if (kind === 'comic' && draft.comicStyle) return { request_key: requestKey, confirm_cost: true, language: draft.language,
    comic_style: draft.comicStyle, ...(draft.comicSources && { comic_sources: draft.comicSources }), comic_length: draft.comicLength ?? 'medium', aspect_ratio: draft.aspectRatio, focus_instructions: draft.focus.trim() };
  if (isCurriculumFormat(kind)) return { ...sources, request_key: requestKey, language: sourceLanguage, confirm_cost: false, include_practice: draft.includePractice,
    ...(kind === 'audio_overview' && { audio_length: draft.audioLength ?? 'standard', audio_focus: draft.audioFocus ?? 'concepts' }) };
  return { ...sources, ...(kind === 'quiz' && draft.quizLimit && {quiz_limit: draft.quizLimit}), request_key: requestKey, language: draft.language, confirm_cost: true, difficulty: draft.difficulty,
    duration_minutes: draft.duration, style: draft.style, focus_instructions: draft.focus.trim(),
    ...(kind === 'notes' && { include_examples: draft.includeExamples, ...(draft.reportFormat && { report_format: draft.reportFormat }) }),
    ...(kind === 'video' && { aspect_ratio: draft.aspectRatio }),
  };
}
export type Generation = { scope: Scope; scopeId: string; title: string; kind: Tool; options: ToolOptions };
type LibraryItem = { id: string; kind: string };
type StudioEntry<T> = { run: Generation; status: string; error?: unknown; result?: T };
export function studioLibrary<T extends LibraryItem>(materials: readonly T[], entries: readonly StudioEntry<T>[]) {
  const latest = new Map(entries.map(entry => [entry.run.options.request_key, entry]));
  const active = [...latest.values()].reverse().filter(e => e.status === 'pending' || e.status === 'error');
  const saved = new Map<string, T>();
  for (const entry of [...entries].reverse()) {
    if (entry.result && entry.result.kind !== 'attempt') saved.set(entry.result.id, entry.result);
  }
  for (const item of materials) if (item.kind !== 'attempt') saved.set(item.id, item);
  return { active, saved: [...saved.values()], empty: !active.length && !saved.size };
}
export function studioPath(jid: string, run: Generation) {
  return `/api/v1/study-journeys/${encodeURIComponent(jid)}/studio/${run.scope}/${encodeURIComponent(run.scope === 'course' ? jid : run.scopeId)}/tools/${run.kind}`;
}
export function codingMode(scope: Scope, topics: readonly { coding_relevant: boolean }[]) {
  if (topics.some(topic => topic.coding_relevant)) return 'standard';
  return scope === 'course' && topics.length ? 'applied' : 'unavailable';
}

export function savedSource(content: Record<string, unknown>, modules?: readonly { topics: readonly { id: string }[] }[]) {
  const { scope, scope_title, source_lesson_ids } = content;
  const ids = new Set(Array.isArray(source_lesson_ids)
    ? source_lesson_ids.filter((id): id is string => typeof id === 'string' && !!id.trim()) : []);
  const matched = modules?.filter(m => m.topics.some(l => ids.has(l.id)));
  const known = new Set(matched?.flatMap(m => m.topics.map(l => l.id)));
  return {
    scope: scope === 'course' || scope === 'module' || scope === 'lesson' ? scope : undefined,
    title: typeof scope_title === 'string' ? scope_title.trim() : '',
    lessons: ids.size || undefined,
    modules: ids.size && [...ids].every(id => known.has(id)) ? matched?.length : undefined,
  };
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
