import type { AppLanguage, TextDirection } from './i18n';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiValidationDetail {
  readonly location: readonly (string | number)[];
  readonly message: string;
  readonly type: string;
}

export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
  readonly language?: AppLanguage;
  readonly text_direction?: TextDirection;
  readonly details?: readonly ApiValidationDetail[];
}

export interface ApiErrorEnvelope {
  readonly error: ApiErrorBody;
}

export type AuthTokenProvider = () => Promise<string | null>;

export interface ApiRequestOptions<TBody = unknown> {
  readonly method?: HttpMethod;
  readonly body?: TBody;
  readonly headers?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, string | number | boolean | null | undefined>>;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly skipAuth?: boolean;
  readonly appLanguage?: AppLanguage;
  readonly correlationId?: string;
}
