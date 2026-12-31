import { z } from 'zod';

import type {
  BackendGoogleSessionResponse,
  BackendRevokeSessionResponse,
} from '../types/auth.ts';

const AppLanguageSchema = z.enum(['en', 'ar']);
const TextDirectionSchema = z.enum(['ltr', 'rtl']);

const BackendAppLocaleEnvelopeSchema = z.object({
  app_language: AppLanguageSchema.optional(),
  language: z.string().min(1).optional(),
  locale: z.string().min(1).optional(),
  text_direction: TextDirectionSchema,
  is_rtl: z.boolean(),
  label: z.string().min(1).optional(),
});

const BackendContentLocaleEnvelopeSchema = z.object({
  language: z.string().min(1),
  text_direction: TextDirectionSchema,
  is_rtl: z.boolean(),
});

export const BackendGoogleSessionResponseSchema = z.object({
  user_id: z.string().trim().min(1),
  is_new_user: z.boolean(),
  is_admin: z.boolean().optional(),
  auth_mode: z.enum(['firebase', 'dev_token']),
  sign_in_provider: z.string().trim().min(1),
  email_verified: z.boolean(),
  sign_in_count: z.number().int().min(1),
  has_student_profile: z.boolean(),
  onboarding_status: z.enum(['not_started', 'in_progress', 'completed']).optional(),
  onboarding_completed: z.boolean().optional(),
  missing_mandatory_fields: z.array(z.string()).optional(),
  missing_optional_fields: z.array(z.string()).optional(),
  profile_photo_status: z
    .enum(['pending', 'skipped', 'original_approved', 'enhanced_approved', 'removed'])
    .optional(),
  photo_step_completed: z.boolean().optional(),
  has_approved_profile_photo: z.boolean().optional(),
  completion_percentage: z.number().int().min(0).max(100).optional(),
  app_language: AppLanguageSchema,
  content_language: z.string().trim().min(1),
  app_locale: BackendAppLocaleEnvelopeSchema,
  content_locale: BackendContentLocaleEnvelopeSchema,
});

export const BackendRevokeSessionResponseSchema = z.object({
  user_id: z.string().trim().min(1),
  sessions_revoked: z.boolean(),
  tokens_revoked_before_epoch: z.number().int().min(0),
  revoked_at: z.string().trim().min(1),
  firebase_revocation_attempted: z.boolean(),
  firebase_revoked: z.boolean(),
});

export class MalformedBackendSessionError extends Error {
  public readonly status = 502;
  public readonly code = 'malformed_response';

  public constructor(message: string) {
    super(message);
    this.name = 'MalformedBackendSessionError';
  }
}

/**
 * Validates the FastAPI `POST /api/v1/auth/google/session` response payload at runtime
 * and verifies that `user_id` matches the authenticated Firebase UID so unvalidated
 * or mismatched responses can never enter authenticated application state.
 */
export function validateBackendGoogleSessionResponse(
  rawPayload: unknown,
  expectedFirebaseUid?: string,
): BackendGoogleSessionResponse {
  const parsed = BackendGoogleSessionResponseSchema.safeParse(rawPayload);
  if (!parsed.success) {
    throw new MalformedBackendSessionError(
      'Backend session response failed schema validation.',
    );
  }
  if (
    expectedFirebaseUid &&
    parsed.data.auth_mode === 'firebase' &&
    parsed.data.user_id !== expectedFirebaseUid
  ) {
    throw new MalformedBackendSessionError(
      'Backend session user_id did not match the authenticated Firebase user.',
    );
  }
  return parsed.data;
}

export function validateBackendRevokeSessionResponse(
  rawPayload: unknown,
): BackendRevokeSessionResponse {
  const parsed = BackendRevokeSessionResponseSchema.safeParse(rawPayload);
  if (!parsed.success) {
    throw new MalformedBackendSessionError(
      'Backend session revocation response failed schema validation.',
    );
  }
  return parsed.data;
}
