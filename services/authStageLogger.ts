import { appLogger, redactLogString } from '../utils/logger.ts';

export type AuthDiagnosticStage =
  | 'GOOGLE_OAUTH_STARTED'
  | 'GOOGLE_OAUTH_CALLBACK_RECEIVED'
  | 'GOOGLE_OAUTH_CANCELLED'
  | 'GOOGLE_OAUTH_FAILED'
  | 'FIREBASE_CREDENTIAL_CREATED'
  | 'FIREBASE_SIGN_IN_SUCCEEDED'
  | 'FIREBASE_ID_TOKEN_RETRIEVED'
  | 'BACKEND_SESSION_REQUEST_STARTED'
  | 'BACKEND_SESSION_SUCCEEDED'
  | 'BACKEND_SESSION_FAILED'
  | 'AUTHENTICATION_COMPLETED';

export interface SanitizedAuthStageMetadata {
  readonly platform?: string;
  readonly httpStatus?: number;
  readonly errorCode?: string;
  readonly sanitizedMessage?: string;
  readonly isNewUser?: boolean;
  readonly hasStudentProfile?: boolean;
  readonly retryAttempt?: boolean;
}

export interface AuthStageDiagnosticEvent {
  readonly stage: AuthDiagnosticStage;
  readonly timestamp: string;
  readonly metadata: SanitizedAuthStageMetadata;
}

const MAX_STAGE_BUFFER = 50;
const stageEventsBuffer: AuthStageDiagnosticEvent[] = [];

const isDevEnvironment = (): boolean =>
  typeof __DEV__ !== 'undefined' ? Boolean(__DEV__) : process.env.NODE_ENV !== 'production';

function sanitizeMetadata(
  raw: SanitizedAuthStageMetadata = {},
): SanitizedAuthStageMetadata {
  const clean: {
    platform?: string;
    httpStatus?: number;
    errorCode?: string;
    sanitizedMessage?: string;
    isNewUser?: boolean;
    hasStudentProfile?: boolean;
    retryAttempt?: boolean;
  } = {};

  if (typeof raw.platform === 'string' && raw.platform) {
    clean.platform = redactLogString(raw.platform).slice(0, 24);
  }
  if (typeof raw.httpStatus === 'number' && Number.isFinite(raw.httpStatus)) {
    clean.httpStatus = raw.httpStatus;
  }
  if (typeof raw.errorCode === 'string' && raw.errorCode) {
    clean.errorCode = redactLogString(raw.errorCode).slice(0, 80);
  }
  if (typeof raw.sanitizedMessage === 'string' && raw.sanitizedMessage) {
    clean.sanitizedMessage = redactLogString(raw.sanitizedMessage).slice(0, 200);
  }
  if (typeof raw.isNewUser === 'boolean') {
    clean.isNewUser = raw.isNewUser;
  }
  if (typeof raw.hasStudentProfile === 'boolean') {
    clean.hasStudentProfile = raw.hasStudentProfile;
  }
  if (typeof raw.retryAttempt === 'boolean') {
    clean.retryAttempt = raw.retryAttempt;
  }
  return clean;
}

/**
 * Development-only authentication stage tracer.
 * Records only allowlisted stage names, HTTP status codes, and redacted error summaries.
 * Never logs OAuth authorization codes, Firebase ID tokens, access/refresh tokens, or secrets.
 */
export function recordAuthDiagnosticStage(
  stage: AuthDiagnosticStage,
  metadata: SanitizedAuthStageMetadata = {},
): void {
  if (!isDevEnvironment()) {
    return;
  }

  const sanitized = sanitizeMetadata(metadata);
  const event: AuthStageDiagnosticEvent = {
    stage,
    timestamp: new Date().toISOString(),
    metadata: sanitized,
  };

  stageEventsBuffer.push(event);
  if (stageEventsBuffer.length > MAX_STAGE_BUFFER) {
    stageEventsBuffer.splice(0, stageEventsBuffer.length - MAX_STAGE_BUFFER);
  }

  const metaPairs = Object.entries(sanitized)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(' ');
  appLogger.info(
    metaPairs ? `[MasariAuthStage] ${stage} ${metaPairs}` : `[MasariAuthStage] ${stage}`,
  );
}

export function getRecentAuthStageEvents(): readonly AuthStageDiagnosticEvent[] {
  return [...stageEventsBuffer];
}

export function clearAuthStageEvents(): void {
  stageEventsBuffer.length = 0;
}
