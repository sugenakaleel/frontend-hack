import { apiClient } from '@/services/apiClient';

const base = '/api/v1/study-journeys';
export type Prefs = {
  career_goal: string;
  proficiency: string;
  preferences: string[];
  focus_areas: string[];
  daily_hours: number;
  instructions: string;
  timezone: string;
  language: 'en' | 'ar';
};
export type Summary = {
  journey_id: string;
  career_goal: string;
  status: string;
  generation_status: string;
  course_progress?: { completed_lessons: number; total_lessons: number; is_complete: boolean };
};
export type Topic = {
  id: string;
  title: string;
  skill_name?: string;
  description: string;
  objectives: string[];
  exercises: string[];
  subtopics: string[];
  assessment: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimated_minutes: number;
  outcome: string;
  prerequisite_ids: string[];
  subtopic_ids: string[];
  coding_relevant: boolean;
};
export type CourseEarnedSkill = {
  journey_id: string;
  career_goal: string;
  week_number: number;
  topic_id: string;
  skill_name: string;
  task_ids: string[];
  earned_at: string;
  evidence_type: 'course_completion';
  verification_status: 'course_earned';
};
export type Week = {
  week_number: number;
  skill_targets?: Pick<CourseEarnedSkill, 'topic_id' | 'skill_name' | 'task_ids'>[];
  theme: string;
  welcome_message?: string;
  starts: string;
  ends: string;
  tasks: {
    task_id: string;
    optional?: boolean;
    date: string;
    title: string;
    description?: string;
    expected_outcome: string;
    estimated_minutes: number;
    actual_minutes?: number;
    note?: string;
    topic_id?: string;
    status: string;
  }[];
};
export type Material = {
  id: string;
  kind:
    | 'video'
    | 'notes'
    | 'slides'
    | 'mind_map'
    | 'audio_overview'
    | 'infographic'
    | 'comic'
    | 'flashcards'
    | 'quiz'
    | 'coding'
    | 'tutor'
    | 'project'
    | 'bookmark'
    | 'attempt';
  topic: string;
  title?: string | null;
  created?: string;
  source_count?: number | null;
  content: Record<string, unknown>;
};
export type Detail = Summary & {
  course_earned_skills?: CourseEarnedSkill[];
  preferences: Prefs;
  curriculum: {
    modules: {
      id: string;
      title: string;
      description: string;
      assessment: string;
      topics: Topic[];
    }[];
    capstone_projects: string[];
  } | null;
  current_week: Week | null;
  history: Week[];
  materials: Omit<Material, 'content'>[];
};
export type Resource = {
  title: string;
  url: string;
  provider: string;
  description?: string;
  level?: string;
  resource_type?: string;
  price_status?: 'free' | 'paid' | 'unknown';
  price?: string | number;
  duration_minutes?: number;
  certificate_available?: boolean;
  source_name?: string;
  verified_at?: string;
};
export type Groups = Record<'free' | 'paid' | 'unknown', Resource[]>;
export type PassportSkill = {
  skill_id: string;
  canonical_name: string;
  proficiency_level: string | null;
  status: string;
  evidence: { verification_status: string }[];
};
export type Comparison = {
  career_title?: string;
  notice?: string;
  skills: { catalogue_skill: string; status: string }[];
};
export type PassportAnalysis = {
  agent_response_mode: string;
  agent_summary: string;
  skill_notes: {
    skill_id: string;
    skill: string;
    proficiency_level: string | null;
    evidence_count: number;
    evidence_statuses: string[];
    evidence_types: string[];
  }[];
};
export const learningApi = {
  list: () => apiClient.request<{ journeys: Summary[] }>(base),
  get: (id: string) => apiClient.request<Detail>(`${base}/${id}`),
  create: (prefs: Prefs, key: string) =>
    apiClient.request<Detail>(base, {
      method: 'POST',
      body: { ...prefs, request_key: key },
    }),
  retry: (id: string) =>
    apiClient.request<Detail>(`${base}/${id}/generate`, { method: 'POST' }),
  patch: (
    id: string,
    body: Partial<Omit<Prefs, 'career_goal'>> & {
      status?: 'active' | 'paused';
    },
  ) =>
    apiClient.request<Detail>(`${base}/${id}`, { method: 'PATCH', body }),
  progress: (
    id: string,
    week: number,
    task: string,
    status: string,
    note: string,
    actualMinutes?: number,
  ) =>
    apiClient.request<Detail>(
      `${base}/${id}/weeks/${week}/tasks/${encodeURIComponent(task)}`,
      {
        method: 'PATCH',
        body: { status, note, actual_minutes: actualMinutes },
      },
    ),
  passport: () =>
    apiClient.request<{ skills: PassportSkill[]; course_earned_skills: CourseEarnedSkill[] }>(
      '/api/v1/future-skills-passport',
    ),
  comparison: (journeyId?: string) =>
    apiClient.request<Comparison>(
      `/api/v1/future-skills-passport/career-comparison${
        journeyId ? `?journey_id=${encodeURIComponent(journeyId)}` : ''
      }`,
    ),
  analyzePassport: (question: string, journeyId?: string) =>
    apiClient.request<PassportAnalysis>(
      `/api/v1/future-skills-passport/analyze${
        journeyId ? `?journey_id=${encodeURIComponent(journeyId)}` : ''
      }`,
      {
        method: 'POST',
        body: { question },
        timeoutMs: 160000,
      },
    ),
  resources: (id: string, topic: string) =>
    apiClient.request<Groups>(`${base}/${id}/topics/${topic}/resources`),
  tool: (
    id: string,
    topic: string,
    kind: string,
    body: Record<string, unknown>,
  ) =>
    apiClient.request<Material>(`${base}/${id}/topics/${topic}/tools/${kind}`, {
      method: 'POST',
      body,
      timeoutMs: 160000,
    }),
  material: (id: string, mid: string) =>
    apiClient.request<Material>(`${base}/${id}/materials/${mid}`),
  videoStatus: (lid: string) =>
    apiClient.request<{
      lecture_status: string;
      final_mp4_artifact_id?: string;
      error_code?: string | null;
      job?: {
        status: string;
        stage: string;
        progress_percent: number;
        error_code?: string | null;
      } | null;
    }>(`/api/v1/lectures/${lid}/status`),
  retryVideo: (lid: string) =>
    apiClient.request<{ job_id: string; status: string }>(
      `/api/v1/lectures/${lid}/retry`,
      { method: 'POST', body: { confirm_cost: true } },
    ),
};
