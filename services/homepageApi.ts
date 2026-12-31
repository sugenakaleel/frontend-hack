import { apiClient } from '@/services/apiClient';
import type { MasariStudentProfile } from '@/types/onboarding';

export interface VerifiedOpportunityItem {
  readonly id: string;
  readonly title: string;
  readonly organization?: string;
  readonly employer?: string;
  readonly provider?: string;
  readonly location?: string;
  readonly emirate?: string;
  readonly category?: string;
  readonly record_type?: string;
  readonly lifecycle_status?: string;
  readonly effective_status?: string;
  readonly remote_status?: string;
  readonly deadline?: string | null;
  readonly application_deadline?: string | null;
  readonly duration?: string | null;
  readonly eligibility?: string | null;
  readonly eligibility_status?: string;
  readonly required_skills?: readonly string[];
  readonly required_education?: readonly string[];
  readonly required_graduation_status?: readonly string[];
  readonly required_qualifications?: readonly string[];
  readonly compensation_or_funding?: string | null;
  readonly verified_compensation?: string | null;
  readonly url?: string;
  readonly application_url?: string;
  readonly official_url?: string;
  readonly source_url?: string;
  readonly summary?: string;
  readonly description?: string;
  readonly verified?: boolean;
  readonly source_verified?: boolean;
  readonly verification_status?: string;
  readonly is_saved?: boolean;
  readonly match_reason_en?: string;
  readonly match_reason_ar?: string;
  readonly matched_signals?: readonly string[];
}

export type ExploreResearchStatus = 'ready' | 'partial' | 'unavailable' | 'no_matches';

export interface ExploreResearchResponse {
  readonly items: readonly VerifiedOpportunityItem[];
  readonly agents_used: readonly string[];
  readonly status: ExploreResearchStatus;
}

export interface OpportunityListResponse {
  readonly results: readonly VerifiedOpportunityItem[];
  readonly total: number;
  readonly notice?: string;
}

export interface OpportunityRecommendationsResponse {
  readonly results: readonly VerifiedOpportunityItem[];
  readonly total: number;
  readonly saved_ids: readonly string[];
  readonly personalized: boolean;
}

export interface SavedOpportunityRecord {
  readonly opportunity_id: string;
  readonly saved_at: string;
  readonly opportunity: VerifiedOpportunityItem;
  readonly freshness_status: 'current' | 'stale';
}

export interface StudentOpportunityApplicationItem {
  readonly application_id: string;
  readonly opportunity_id: string;
  readonly opportunity_title?: string;
  readonly organization?: string;
  readonly status: string;
  readonly updated_at?: string;
  readonly created_at?: string;
}

export interface StudentLearningPathItem {
  readonly path_id?: string;
  readonly id?: string;
  readonly title?: string;
  readonly career_title?: string;
  readonly career_id?: string;
  readonly category?: string;
  readonly level?: string;
  readonly description?: string;
  readonly status?: string;
  readonly completion_percentage?: number;
  readonly completed_topic_count?: number;
  readonly topic_count?: number;
}

export interface VerifiedCourseRecommendationItem {
  readonly id: string;
  readonly title: string;
  readonly provider: string;
  readonly category: string;
  readonly skills: readonly string[];
  readonly description: string;
  readonly url: string;
  readonly source_url?: string;
  readonly source_name?: string;
  readonly verified: boolean;
  readonly reason_en: string;
  readonly reason_ar: string;
}

export interface LearningPathListResponse {
  readonly paths: readonly StudentLearningPathItem[];
}

export interface LearningRecommendationsResponse {
  readonly paths: readonly StudentLearningPathItem[];
  readonly recommended_courses: readonly VerifiedCourseRecommendationItem[];
  readonly total_courses: number;
}

export interface StudentNotificationItem {
  readonly notification_id?: string;
  readonly id?: string;
  readonly notification_type?: string;
  readonly title?: string;
  readonly display_title?: string;
  readonly body?: string;
  readonly display_body?: string;
  readonly is_read?: boolean;
  readonly created_at?: string;
}

export interface CareerChatSource {
  readonly title: string;
  readonly url: string;
}

export interface CareerChatResponse {
  readonly reply: string;
  readonly sources: readonly CareerChatSource[];
  readonly workflow_id: string;
  readonly data_notice?: string | null;
}

export function isOpportunityVerified(item: VerifiedOpportunityItem): boolean {
  return item.verification_status != null
    ? item.verification_status === 'verified'
    : item.verified === true || item.source_verified === true;
}

export function normalizeOpportunitySnapshot(
  raw: VerifiedOpportunityItem,
): VerifiedOpportunityItem {
  return {
    ...raw,
    id: raw.id,
    title: raw.title,
    organization: raw.organization || raw.employer || raw.provider || 'UAE Partner',
    location: raw.location || raw.emirate || 'UAE',
    category: raw.category || raw.record_type || 'Opportunity',
    application_deadline: raw.application_deadline || raw.deadline || null,
    official_url:
      raw.application_url || raw.official_url || raw.url || raw.source_url || '',
    verified: isOpportunityVerified(raw),
  };
}

export const homepageApi = {
  async listOpportunities(
    limit = 24,
    filters?: { readonly query?: string; readonly category?: string },
  ): Promise<OpportunityListResponse> {
    return apiClient.request<OpportunityListResponse>('/api/v1/opportunities', {
      method: 'GET',
      query: {
        limit,
        query: filters?.query?.trim() || undefined,
        category: filters?.category?.trim() || undefined,
      },
    });
  },

  async listRecommendedOpportunities(
    limit = 6,
  ): Promise<OpportunityRecommendationsResponse> {
    const response = await apiClient.request<OpportunityRecommendationsResponse>(
      '/api/v1/explore/feed',
      {
        method: 'GET',
        query: { limit },
      },
    );
    // Never turn a non-personalized or incompatible response into a generic feed.
    if (!response.personalized) return { ...response, results: [], total: 0 };
    if (limit !== 100 || response.total <= response.results.length) return response;
    // A jobs-heavy first page can hide whole categories. Supplement it only with
    // verified matches from the same personalized endpoint, never generic listings.
    const present = new Set(response.results.map(item => item.category));
    const missing = ['hackathon', 'scholarship', 'training_programme', 'research_programme'].filter(category => !present.has(category));
    const extra = await Promise.allSettled(missing.map(category => apiClient.request<OpportunityRecommendationsResponse>('/api/v1/explore/feed', { method: 'GET', query: { limit: 4, category } })));
    const rows = new Map(response.results.map(item => [item.id, item]));
    for (const page of extra) if (page.status === 'fulfilled' && page.value.personalized === true) for (const item of page.value.results) rows.set(item.id, item);
    return { ...response, results: Array.from(rows.values()) };
  },

  researchOpportunities(): Promise<ExploreResearchResponse> {
    return apiClient.request('/api/v1/explore/research', { method: 'POST', timeoutMs: 90_000 });
  },

  dismissRecommendation(itemId: string): Promise<{ dismissed: boolean }> {
    return apiClient.request(`/api/v1/explore/items/${encodeURIComponent(itemId)}/dismiss`, { method: 'POST' });
  },

  async getOpportunityDetail(
    opportunityId: string,
  ): Promise<VerifiedOpportunityItem> {
    return apiClient.request<VerifiedOpportunityItem>(
      `/api/v1/opportunities/${encodeURIComponent(opportunityId)}`,
      { method: 'GET' },
    );
  },

  async listSavedOpportunities(): Promise<readonly SavedOpportunityRecord[]> {
    return apiClient.request<readonly SavedOpportunityRecord[]>(
      '/api/v1/opportunities/saved',
      { method: 'GET' },
    );
  },

  async saveOpportunity(opportunityId: string): Promise<SavedOpportunityRecord> {
    return apiClient.request<SavedOpportunityRecord>(
      `/api/v1/opportunities/${encodeURIComponent(opportunityId)}/saved`,
      { method: 'PUT' },
    );
  },

  async unsaveOpportunity(
    opportunityId: string,
  ): Promise<{ readonly deleted: boolean }> {
    return apiClient.request<{ readonly deleted: boolean }>(
      `/api/v1/opportunities/${encodeURIComponent(opportunityId)}/saved`,
      { method: 'DELETE' },
    );
  },

  async listOpportunityApplications(
    limit = 10,
  ): Promise<readonly StudentOpportunityApplicationItem[]> {
    return apiClient.request<readonly StudentOpportunityApplicationItem[]>(
      '/api/v1/opportunities/applications',
      {
        method: 'GET',
        query: { limit },
      },
    );
  },

  async listLearningPaths(): Promise<LearningPathListResponse> {
    return apiClient.request<LearningPathListResponse>('/api/v1/learning-paths', {
      method: 'GET',
    });
  },

  async listLearningRecommendations(
    limit = 8,
  ): Promise<LearningRecommendationsResponse> {
    return apiClient.request<LearningRecommendationsResponse>(
      '/api/v1/learning/recommendations',
      {
        method: 'GET',
        query: { limit },
      },
    );
  },

  async listNotifications(limit = 10): Promise<readonly StudentNotificationItem[]> {
    return apiClient.request<readonly StudentNotificationItem[]>(
      `/api/v1/opportunities/notifications?limit=${limit}`,
      { method: 'GET' },
    );
  },

  async askCareerAssistant(params: {
    readonly profile: MasariStudentProfile | null;
    readonly message: string;
    readonly history: readonly {
      readonly role: 'user' | 'assistant';
      readonly content: string;
    }[];
  }): Promise<CareerChatResponse> {
    const p = params.profile;
    const chatProfile = {
      name: (p?.full_name || 'Student').slice(0, 80),
      age: 20,
      emirate: (
        p?.preferred_job_location ||
        p?.country_of_residence ||
        'UAE'
      ).slice(0, 80),
      commute_minutes: 45,
      women_friendly_preferences: [],
      parent_language: p?.preferred_language === 'ar' ? 'ar' : 'en',
      counsellor_contacted: false,
      education_level: (p?.education_level || 'undergraduate').slice(0, 80),
      school_or_university: (p?.institution || '').slice(0, 120),
      expected_graduation: p?.graduation_year ? String(p.graduation_year) : '',
      favourite_subjects: (p?.field_of_study
        ? [p.field_of_study.slice(0, 80)]
        : []
      ).slice(0, 10),
      interests: (p?.career_interests ?? []).slice(0, 10),
      skills: (p?.skills ?? []).slice(0, 20),
      career_preferences: [
        ...(p?.preferred_roles ?? []),
        p?.preferred_job_type,
      ]
        .filter(Boolean)
        .join(', ')
        .slice(0, 500),
      goal: (
        (p?.career_goals ?? []).join('; ') ||
        (p?.career_interests ?? []).join(', ') ||
        'Explore UAE student career pathways'
      ).slice(0, 500),
      synthetic_demo: false,
      student_consent: true,
      guardian_consent: true,
    };

    return apiClient.request<CareerChatResponse, Record<string, unknown>>(
      '/api/v1/chat',
      {
        method: 'POST',
        timeoutMs: 45000,
        body: {
          profile: chatProfile,
          message: params.message.trim().slice(0, 1500),
          history: params.history.slice(-8),
        },
      },
    );
  },
};
