const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const GOOGLE_ACCESS_TOKEN_PATTERN = /\bya29\.[A-Za-z0-9._-]+\b/g;
const GOOGLE_API_KEY_PATTERN = /\bAIza[A-Za-z0-9_-]{20,}\b/g;
const OAUTH_PARAM_PATTERN =
  /\b(code|id_token|access_token|refresh_token|client_secret|code_verifier)=([^&\s"']+)/gi;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const UAE_PHONE_PATTERN = /(?:\+971|00971|05\d)[\s-]?\d{2,3}[\s-]?\d{3}[\s-]?\d{3,4}/g;

export function redactLogString(input: string): string {
  return input
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(JWT_PATTERN, '[REDACTED_JWT]')
    .replace(GOOGLE_ACCESS_TOKEN_PATTERN, '[REDACTED_ACCESS_TOKEN]')
    .replace(GOOGLE_API_KEY_PATTERN, '[REDACTED_API_KEY]')
    .replace(OAUTH_PARAM_PATTERN, '$1=[REDACTED]')
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(UAE_PHONE_PATTERN, '[REDACTED_PHONE]');
}

const isDevelopmentRuntime =
  typeof __DEV__ !== 'undefined' ? Boolean(__DEV__) : process.env.NODE_ENV !== 'production';

/**
 * Development-only logger that strips tokens and student PII and emits nothing in production builds.
 */
export const appLogger = {
  info(message: string): void {
    if (isDevelopmentRuntime) {
      console.log(redactLogString(message));
    }
  },
  warn(message: string): void {
    if (isDevelopmentRuntime) {
      console.warn(redactLogString(message));
    }
  },
  error(message: string): void {
    if (isDevelopmentRuntime) {
      console.error(redactLogString(message));
    }
  },
};
