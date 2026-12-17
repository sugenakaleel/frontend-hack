export type PhotoFlowErrorContext = 'enhance' | 'upload' | 'general';

export interface ClassifiedPhotoError {
  readonly code:
    | 'network_error'
    | 'session_expired'
    | 'upload_failed'
    | 'ai_unavailable'
    | 'file_too_large'
    | 'invalid_format'
    | 'consent_required';
  readonly messageKey: string;
  readonly fallbackMessage: string;
  readonly canRetry: boolean;
  readonly canUseOriginal: boolean;
}

/**
 * Classifies backend/network errors across photo capture, upload, and Gemini enhancement
 * into accurate, actionable user-facing messages without hiding real failures.
 */
export function classifyPhotoWorkflowError(
  error: unknown,
  context: PhotoFlowErrorContext = 'general',
): ClassifiedPhotoError {
  const errObj = typeof error === 'object' && error !== null ? error : {};
  const status = Number((errObj as { status?: unknown }).status ?? 0);
  const code = String((errObj as { code?: unknown }).code ?? '').toLowerCase();
  const rawMessage =
    error instanceof Error ? error.message.toLowerCase() : '';

  if (status === 401 || code === 'unauthorized' || code === 'token_expired') {
    return {
      code: 'session_expired',
      messageKey: 'photo.errSessionExpired',
      fallbackMessage: 'Your session has expired. Please sign in again.',
      canRetry: false,
      canUseOriginal: false,
    };
  }

  if (code === 'ai_consent_required') {
    return {
      code: 'consent_required',
      messageKey: 'photo.errConsentRequired',
      fallbackMessage: 'Please confirm AI processing consent before enhancing your photo.',
      canRetry: true,
      canUseOriginal: true,
    };
  }

  if (status === 413 || code === 'payload_too_large' || code === 'file_too_large') {
    return {
      code: 'file_too_large',
      messageKey: 'photo.errFileTooLarge',
      fallbackMessage: 'This photo is too large to upload. Please retake it.',
      canRetry: true,
      canUseOriginal: false,
    };
  }

  if (
    status === 422 ||
    code === 'validation_error' ||
    code === 'invalid_format' ||
    code === 'file_missing'
  ) {
    return {
      code: 'upload_failed',
      messageKey: 'photo.errUploadFailed',
      fallbackMessage: 'Photo upload failed. Please try again.',
      canRetry: true,
      canUseOriginal: context === 'enhance',
    };
  }

  if (
    context === 'enhance' &&
    (status === 502 ||
      status === 503 ||
      status === 504 ||
      status === 408 ||
      status >= 500 ||
      code === 'photo_enhancement_failed' ||
      code === 'request_timeout' ||
      code === 'upstream_failure')
  ) {
    return {
      code: 'ai_unavailable',
      messageKey: 'photo.errAiUnavailable',
      fallbackMessage:
        'AI enhancement is temporarily unavailable. You can still use your original photo.',
      canRetry: true,
      canUseOriginal: true,
    };
  }

  if (
    status === 0 ||
    code === 'network_error' ||
    code === 'request_timeout' ||
    rawMessage.includes('network request failed') ||
    rawMessage.includes('unable to connect') ||
    rawMessage.includes('timed out')
  ) {
    return {
      code: 'network_error',
      messageKey: 'photo.errNetworkUnavailable',
      fallbackMessage: 'Unable to connect. Check your internet connection.',
      canRetry: true,
      canUseOriginal: context === 'enhance',
    };
  }

  if (context === 'enhance') {
    return {
      code: 'ai_unavailable',
      messageKey: 'photo.errAiUnavailable',
      fallbackMessage:
        'AI enhancement is temporarily unavailable. You can still use your original photo.',
      canRetry: true,
      canUseOriginal: true,
    };
  }

  return {
    code: 'upload_failed',
    messageKey: 'photo.errUploadFailed',
    fallbackMessage: 'Photo upload failed. Please try again.',
    canRetry: true,
    canUseOriginal: false,
  };
}
