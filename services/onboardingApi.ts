import { Platform } from 'react-native';
import { randomUUID } from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';

import { apiClient } from '@/services/apiClient';
import { createSerialMutationQueue } from '@/services/profileEditing';

import type { AppLanguage } from '@/types/i18n';
import type {
  AboutMeAutosaveResponse,
  LiveAssistantMode,
  LiveSessionResumeResponse,
  MasariStudentProfilePatch,
  MissingFieldDetail,
  OnboardingCompleteResponse,
  OnboardingProfileResponse,
  OnboardingProfileUpdateResponse,
  OnboardingStatus,
  PhotoMutationResponse,
  StagedEnhancedPhotoResponse,
  UploadedCvSummary,
} from '@/types/onboarding';

const serializeProfileMutation = createSerialMutationQueue();

export interface MissingFieldsSummaryResponse {
  readonly onboarding_status: OnboardingStatus;
  readonly onboarding_completed: boolean;
  readonly missing_mandatory_fields: readonly string[];
  readonly missing_field_details: readonly MissingFieldDetail[];
  readonly completion_percentage: number;
}

export const onboardingApi = {
  getProfile(): Promise<OnboardingProfileResponse> {
    return apiClient.request<OnboardingProfileResponse>('/api/v1/onboarding/profile', {
      method: 'GET',
    });
  },

  updateProfile(patch: MasariStudentProfilePatch): Promise<OnboardingProfileUpdateResponse> {
    return serializeProfileMutation(() => apiClient.request<OnboardingProfileUpdateResponse, MasariStudentProfilePatch>(
      '/api/v1/onboarding/profile',
      {
        method: 'PATCH',
        body: patch,
      },
    ));
  },

  autosaveAboutMe(additionalInformation: string): Promise<AboutMeAutosaveResponse> {
    return serializeProfileMutation(() => apiClient.request<
      AboutMeAutosaveResponse,
      { readonly additional_information: string }
    >('/api/v1/onboarding/profile/about-me', {
      method: 'PATCH',
      body: { additional_information: additionalInformation },
    }));
  },

  getMissingFields(): Promise<MissingFieldsSummaryResponse> {
    return apiClient.request<MissingFieldsSummaryResponse>(
      '/api/v1/onboarding/missing-fields',
      {
        method: 'GET',
      },
    );
  },

  completeOnboarding(
    profileUpdates?: MasariStudentProfilePatch,
  ): Promise<OnboardingCompleteResponse> {
    return serializeProfileMutation(() => apiClient.request<
      OnboardingCompleteResponse,
      { readonly profile_updates?: MasariStudentProfilePatch }
    >('/api/v1/onboarding/complete', {
      method: 'POST',
      body: profileUpdates ? { profile_updates: profileUpdates } : {},
    }));
  },

  resumeOrStartLiveSession(params: {
    readonly mode: LiveAssistantMode;
    readonly preferredLanguage: AppLanguage;
  }): Promise<LiveSessionResumeResponse> {
    return apiClient.request<
      LiveSessionResumeResponse,
      { readonly mode: LiveAssistantMode; readonly preferred_language: AppLanguage }
    >('/api/v1/onboarding/resume', {
      method: 'POST',
      body: {
        mode: params.mode,
        preferred_language: params.preferredLanguage,
      },
    });
  },

  async uploadSupportingCv(params: {
    readonly uri: string;
    readonly name: string;
    readonly mimeType: string;
    readonly age: number;
    readonly studentConsent: boolean;
    readonly guardianConsent: boolean;
  }): Promise<UploadedCvSummary> {
    const upload = async (uri: string) => {
      const res = await apiClient.uploadMultipart<{
        readonly document: UploadedCvSummary;
      }>('/api/v1/cvs', {
        fileUri: uri,
        fieldName: 'file',
        filename: params.name,
        mimeType: params.mimeType,
        parameters: {
          age: String(params.age),
          student_consent: String(params.studentConsent),
          guardian_consent: String(params.guardianConsent),
        },
        maxBytes: 5 * 1024 * 1024,
        timeoutMs: 45_000,
      });
      return res.document;
    };
    if (Platform.OS === 'web') return upload(params.uri);
    // Native multipart uses the local basename, not the name reported by the picker.
    if (!FileSystem.cacheDirectory) throw new Error('Device cache is unavailable.');
    const directory = `${FileSystem.cacheDirectory}resume-${randomUUID()}/`;
    const filename = params.name.split(/[\\/]/).pop() || 'resume.pdf';
    const namedUri = `${directory}${encodeURIComponent(filename)}`;
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    try {
      await FileSystem.copyAsync({ from: params.uri, to: namedUri });
      return await upload(namedUri);
    } finally {
      await FileSystem.deleteAsync(directory, { idempotent: true }).catch(() => undefined);
    }
  },

  stageAiEnhancedPhoto(params: {
    readonly uri: string;
    readonly name: string;
    readonly mimeType: string;
    readonly aiEnhancementConsent: boolean;
  }): Promise<StagedEnhancedPhotoResponse> {
    return apiClient.uploadMultipart<StagedEnhancedPhotoResponse>(
      '/api/v1/onboarding/profile/photo/enhance',
      {
        fileUri: params.uri,
        fieldName: 'file',
        filename: params.name,
        mimeType: params.mimeType,
        parameters: {
          ai_enhancement_consent: params.aiEnhancementConsent ? 'true' : 'false',
        },
        timeoutMs: 90_000,
      },
    );
  },

  stageAiEnhancedFromCurrentPhoto(params: {
    readonly aiEnhancementConsent: boolean;
  }): Promise<StagedEnhancedPhotoResponse> {
    return apiClient.request<
      StagedEnhancedPhotoResponse,
      { readonly ai_enhancement_consent: boolean }
    >('/api/v1/onboarding/profile/photo/enhance-current', {
      method: 'POST',
      body: { ai_enhancement_consent: params.aiEnhancementConsent },
      timeoutMs: 90_000,
    });
  },

  approveEnhancedPhoto(params: {
    readonly stagedObjectId: string;
    readonly originalCapture?: {
      readonly uri: string;
      readonly name: string;
      readonly mimeType: string;
    } | null;
    readonly storeOriginalConsented?: boolean;
    readonly discardPreviousStagedIds?: readonly string[];
  }): Promise<PhotoMutationResponse> {
    const originalCapture = params.originalCapture;
    if (params.storeOriginalConsented && originalCapture) {
      const parameters: Record<string, string> = {
        staged_object_id: params.stagedObjectId,
        store_original_consented: 'true',
      };
      if (
        params.discardPreviousStagedIds &&
        params.discardPreviousStagedIds.length > 0
      ) {
        parameters.discard_previous_staged_ids =
          params.discardPreviousStagedIds.join(',');
      }
      return serializeProfileMutation(() => apiClient.uploadMultipart<PhotoMutationResponse>(
        '/api/v1/onboarding/profile/photo/approve-enhanced',
        {
          fileUri: originalCapture.uri,
          fieldName: 'original_file',
          filename: originalCapture.name,
          mimeType: originalCapture.mimeType,
          parameters,
          timeoutMs: 60_000,
        },
      ));
    }
    return serializeProfileMutation(() => apiClient.request<
      PhotoMutationResponse,
      {
        readonly staged_object_id: string;
        readonly discard_previous_staged_ids?: readonly string[];
      }
    >('/api/v1/onboarding/profile/photo/approve-enhanced', {
      method: 'POST',
      body: {
        staged_object_id: params.stagedObjectId,
        discard_previous_staged_ids: params.discardPreviousStagedIds,
      },
      timeoutMs: 45_000,
    }));
  },

  approveOriginalPhoto(params: {
    readonly uri: string;
    readonly name: string;
    readonly mimeType: string;
    readonly discardStagedObjectId?: string | null;
  }): Promise<PhotoMutationResponse> {
    const parameters: Record<string, string> = {};
    if (params.discardStagedObjectId) {
      parameters.discard_staged_object_id = params.discardStagedObjectId;
    }
    return serializeProfileMutation(() => apiClient.uploadMultipart<PhotoMutationResponse>(
      '/api/v1/onboarding/profile/photo/approve-original',
      {
        fileUri: params.uri,
        fieldName: 'file',
        filename: params.name,
        mimeType: params.mimeType,
        parameters,
        timeoutMs: 60_000,
      },
    ));
  },

  useStoredOriginalPhoto(): Promise<PhotoMutationResponse> {
    return serializeProfileMutation(() => apiClient.request<PhotoMutationResponse>(
      '/api/v1/onboarding/profile/photo/use-stored-original',
      {
        method: 'POST',
      },
    ));
  },

  skipProfilePhoto(): Promise<PhotoMutationResponse> {
    return serializeProfileMutation(() => apiClient.request<PhotoMutationResponse>(
      '/api/v1/onboarding/profile/photo/skip',
      {
        method: 'POST',
      },
    ));
  },

  removeProfilePhoto(): Promise<PhotoMutationResponse> {
    return serializeProfileMutation(() => apiClient.request<PhotoMutationResponse>(
      '/api/v1/onboarding/profile/photo',
      {
        method: 'DELETE',
      },
    ));
  },
};
