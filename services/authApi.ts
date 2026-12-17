import { isApiBaseUrlConfigured } from '@/config/env';
import { apiClient } from '@/services/apiClient';
import {
  validateBackendGoogleSessionResponse,
  validateBackendRevokeSessionResponse,
} from '@/services/authSchemas';
import type {
  BackendGoogleSessionResponse,
  BackendRevokeSessionResponse,
} from '@/types/auth';
import type { AppLanguage } from '@/types/i18n';

/**
 * Centralized integration with the deployed Career Compass / Masari FastAPI authentication routes:
 * - POST /api/v1/auth/google/session
 * - GET  /api/v1/auth/me
 * - POST /api/v1/auth/revoke
 */
export const authApi = {
  isConfigured(): boolean {
    return isApiBaseUrlConfigured();
  },

  async bootstrapGoogleSession(
    firebaseIdToken: string,
    appLanguage: AppLanguage,
    explicitLanguageSelection = false,
  ): Promise<BackendGoogleSessionResponse> {
    const raw = await apiClient.request<
      unknown,
      { app_language: AppLanguage; explicit_language_selection: boolean }
    >('/api/v1/auth/google/session', {
      method: 'POST',
      skipAuth: true,
      appLanguage,
      headers: {
        Authorization: `Bearer ${firebaseIdToken}`,
      },
      body: {
        app_language: appLanguage,
        explicit_language_selection: explicitLanguageSelection,
      },
    });
    return validateBackendGoogleSessionResponse(raw);
  },

  async updateLanguagePreference(appLanguage: AppLanguage): Promise<void> {
    await apiClient.request<unknown, { app_language: AppLanguage }>(
      '/api/v1/preferences/language',
      {
        method: 'PATCH',
        appLanguage,
        body: {
          app_language: appLanguage,
        },
      },
    );
  },

  async getCurrentSession(): Promise<BackendGoogleSessionResponse> {
    return apiClient.request<BackendGoogleSessionResponse>('/api/v1/auth/me', {
      method: 'GET',
    });
  },

  async revokeSession(firebaseIdToken: string): Promise<BackendRevokeSessionResponse> {
    const raw = await apiClient.request<unknown>('/api/v1/auth/revoke', {
      method: 'POST',
      skipAuth: true,
      timeoutMs: 4000,
      headers: {
        Authorization: `Bearer ${firebaseIdToken}`,
      },
    });
    return validateBackendRevokeSessionResponse(raw);
  },
};
