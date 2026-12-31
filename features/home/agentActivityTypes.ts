export type AgentActivityStatus =
  | 'queued'
  | 'in_progress'
  | 'completed'
  | 'blocked'
  | 'failed';

export type AgentActivityStepStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'blocked';

export interface AgentActivityStep {
  readonly id: string;
  readonly label: string;
  readonly status: AgentActivityStepStatus;
  readonly agent?: string | null;
  readonly tool?: string | null;
  readonly time?: string | null;
  readonly cost?: string | null;
}

export interface AgentActivityItem {
  readonly id: string;
  readonly agent: string;
  readonly action: string;
  readonly tool: string;
  readonly reason: string;
  readonly status: AgentActivityStatus;
  readonly blockedReason?: string | null;
  readonly progressPercent?: number | null;
  readonly time?: string | null;
  readonly cost?: string | null;
  readonly steps?: readonly AgentActivityStep[];
  readonly updatedAt?: string | null;
}

export interface AgentActivityFeedResponse {
  readonly activities: readonly AgentActivityItem[];
  readonly blockedActions: readonly AgentActivityItem[];
}

export interface AgentActivityDataBoundary {
  readonly loadActivities: () => Promise<AgentActivityFeedResponse>;
}

export const defaultEmptyAgentActivityBoundary: AgentActivityDataBoundary = {
  loadActivities: async () => ({
    activities: [],
    blockedActions: [],
  }),
};

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_RE = /(?:\+?\d[\d\s()-]{6,}\d)/g;

/**
 * Defensive UI-side redaction so student PII, raw JSON payloads, or
 * system-prompt markers are never rendered in the Activity Panel.
 */
export function sanitizeAgentDisplayText(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return '[Structured payload hidden]';
  }
  return trimmed
    .replace(EMAIL_RE, '[redacted-email]')
    .replace(PHONE_RE, '[redacted-phone]');
}
