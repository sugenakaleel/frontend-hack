import type { AppLanguage } from './i18n.ts';

export type OnboardingStatus = 'not_started' | 'in_progress' | 'completed';

export type ProfilePhotoStatus =
  | 'pending'
  | 'skipped'
  | 'original_approved'
  | 'enhanced_approved'
  | 'removed';

export type EducationLevelCode =
  | ''
  | 'secondary_school'
  | 'higher_secondary'
  | 'diploma'
  | 'vocational'
  | 'undergraduate'
  | 'graduate'
  | 'other';

export type PreferredJobTypeCode =
  | ''
  | 'full_time'
  | 'part_time'
  | 'internship'
  | 'graduate_trainee'
  | 'remote'
  | 'hybrid'
  | 'flexible';

export interface StudentExperienceItem {
  readonly organization: string;
  readonly role_title: string;
  readonly period: string;
  readonly description: string;
}

export interface MissingFieldDetail {
  readonly field: string;
  readonly label_en: string;
  readonly label_ar: string;
  readonly reason_en: string;
  readonly reason_ar: string;
}

export interface ProfileStrengthSectionItem {
  readonly id: string;
  readonly weight: number;
  readonly earned: number;
  readonly completed: boolean;
  readonly label_en: string;
  readonly label_ar: string;
}

export interface ProfileStrengthSuggestion {
  readonly section: string;
  readonly field: string;
  readonly label_en: string;
  readonly label_ar: string;
}

export interface MasariProfileStrength {
  readonly enrichment_percentage: number;
  readonly completed_sections: readonly string[];
  readonly missing_sections: readonly string[];
  readonly applicable_fields: readonly string[];
  readonly section_breakdown: readonly ProfileStrengthSectionItem[];
  readonly suggestions: readonly ProfileStrengthSuggestion[];
}

export interface MasariStudentProfile {
  readonly user_id?: string;
  readonly full_name: string;
  readonly email: string;
  readonly email_read_only: boolean;
  readonly phone_number: string;
  readonly country_of_residence: string;
  readonly preferred_language: string;
  readonly education_level: EducationLevelCode;
  readonly career_interests: readonly string[];
  readonly preferred_roles?: readonly string[];
  readonly current_occupation?: string;
  readonly institution: string;
  readonly degree?: string;
  readonly field_of_study?: string;
  readonly major_or_course: string;
  readonly graduation_year: number | null;
  readonly academic_achievements: readonly string[];
  readonly internship_experience: readonly StudentExperienceItem[];
  readonly has_no_internship_experience: boolean;
  readonly employment_experience: readonly StudentExperienceItem[];
  readonly has_no_employment_experience: boolean;
  readonly skills: readonly string[];
  readonly projects: readonly string[];
  readonly certifications: readonly string[];
  readonly languages_spoken: readonly string[];
  readonly linkedin_url: string;
  readonly github_url?: string;
  readonly portfolio_url?: string;
  readonly portfolio_or_github_url: string;
  readonly career_goals: readonly string[];
  readonly preferred_job_location: string;
  readonly preferred_job_type: PreferredJobTypeCode;
  readonly cv_document_ids: readonly string[];
  readonly additional_information: string;
  readonly additional_information_updated_at: string | null;
  readonly onboarding_status: OnboardingStatus;
  readonly onboarding_completed: boolean;
  readonly is_new_onboarding_user?: boolean;
  readonly missing_mandatory_fields: readonly string[];
  readonly missing_field_details: readonly MissingFieldDetail[];
  readonly missing_optional_fields?: readonly string[];
  readonly profile_photo_status?: ProfilePhotoStatus;
  readonly photo_step_completed?: boolean;
  readonly has_approved_profile_photo?: boolean;
  readonly has_original_photo_backup?: boolean;
  readonly profile_photo_ai_enhanced?: boolean;
  readonly profile_photo_ai_consent_at?: string | null;
  readonly profile_photo_updated_at?: string | null;
  readonly profile_photo_url?: string | null;
  readonly profile_photo_expires_at?: string | null;
  readonly completion_percentage: number;
  readonly profile_strength?: MasariProfileStrength;
  readonly last_onboarding_topic: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly completed_at: string | null;
}

export interface MasariStudentProfilePatch {
  full_name?: string;
  phone_number?: string;
  country_of_residence?: string;
  preferred_language?: string;
  education_level?: EducationLevelCode;
  career_interests?: string[];
  preferred_roles?: string[];
  current_occupation?: string;
  institution?: string;
  degree?: string;
  field_of_study?: string;
  major_or_course?: string;
  graduation_year?: number | null;
  academic_achievements?: string[];
  internship_experience?: StudentExperienceItem[];
  has_no_internship_experience?: boolean;
  employment_experience?: StudentExperienceItem[];
  has_no_employment_experience?: boolean;
  skills?: string[];
  projects?: string[];
  certifications?: string[];
  languages_spoken?: string[];
  linkedin_url?: string;
  github_url?: string;
  portfolio_url?: string;
  portfolio_or_github_url?: string;
  career_goals?: string[];
  preferred_job_location?: string;
  preferred_job_type?: PreferredJobTypeCode;
  cv_document_ids?: string[];
  additional_information?: string;
  last_onboarding_topic?: string;
  clear_fields?: string[];
}

export interface UploadedCvSummary {
  readonly document_id: string;
  readonly original_filename: string;
  readonly media_type: string;
  readonly size_bytes: number;
  readonly created_at: string;
}

export interface OnboardingProfileResponse {
  readonly profile: MasariStudentProfile;
  readonly cv_documents: readonly UploadedCvSummary[];
  readonly app_language: AppLanguage;
}

export interface OnboardingProfileUpdateResponse {
  readonly saved: boolean;
  readonly profile: MasariStudentProfile;
  readonly app_language: AppLanguage;
}

export interface AboutMeAutosaveResponse {
  readonly saved: boolean;
  readonly additional_information: string;
  readonly saved_at: string;
  readonly profile: MasariStudentProfile;
}

export interface OnboardingCompleteResponse {
  readonly completed: boolean;
  readonly onboarding_status: OnboardingStatus;
  readonly onboarding_completed: boolean;
  readonly profile: MasariStudentProfile;
  readonly app_language: AppLanguage;
}

export type LiveAssistantMode = 'onboarding' | 'profile_update';

export interface LiveSessionResumeResponse {
  readonly session_ticket: string;
  readonly expires_in_seconds: number;
  readonly websocket_path: string;
  readonly model: string;
  readonly mode: LiveAssistantMode;
  readonly language: AppLanguage;
  readonly onboarding_status: OnboardingStatus;
  readonly onboarding_completed: boolean;
  readonly missing_mandatory_fields: readonly string[];
  readonly missing_field_details: readonly MissingFieldDetail[];
  readonly profile: MasariStudentProfile;
}

export interface LiveTranscriptEntry {
  readonly id: string;
  readonly speaker: 'student' | 'agent';
  readonly text: string;
  readonly finished: boolean;
}

export type LiveCallConnectionStatus =
  | 'idle'
  | 'requesting_permission'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'permission_denied'
  | 'error'
  | 'ended';

export interface StagedEnhancedPhotoResponse {
  readonly staged: boolean;
  readonly staged_object_id: string;
  readonly ai_enhanced: boolean;
  readonly ai_consent_at: string;
  readonly model: string;
  readonly media_type: string;
  readonly preview_url: string;
  readonly preview_expires_at: string | null;
}

export interface PhotoMutationResponse {
  readonly approved?: boolean;
  readonly skipped?: boolean;
  readonly removed?: boolean;
  readonly profile_photo_status: ProfilePhotoStatus;
  readonly profile: MasariStudentProfile;
}
