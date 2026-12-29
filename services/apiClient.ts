import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

import { isApiBaseUrlConfigured, publicConfig } from '@/config/env';
import { secureTokenStorage } from '@/services/secureTokenStorage';
import type {
  ApiErrorBody,
  ApiErrorEnvelope,
  ApiRequestOptions,
  AuthTokenProvider,
} from '@/types/api';
import type { AppLanguage } from '@/types/i18n';
import { requestFailureMessage } from '../utils/requestFailureMessage.ts';
import { appLogger } from '@/utils/logger';

export interface MultipartUploadOptions {
  readonly fileUri: string;
  readonly fieldName: string;
  readonly mimeType: string;
  readonly filename?: string;
  readonly parameters?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxBytes?: number;
  readonly appLanguage?: AppLanguage;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly payload?: ApiErrorBody;
  public readonly correlationId?: string;

  public constructor(params: {
    message: string;
    status: number;
    code: string;
    payload?: ApiErrorBody;
    correlationId?: string;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.payload = params.payload;
    this.correlationId = params.correlationId;
  }
}

function isApiErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false;
  }
  const err = (value as { error?: unknown }).error;
  return (
    typeof err === 'object' &&
    err !== null &&
    typeof (err as { code?: unknown }).code === 'string' &&
    typeof (err as { message?: unknown }).message === 'string'
  );
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: ApiRequestOptions['query'],
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export interface ApiClientConfig {
  readonly baseUrlProvider?: () => string;
  readonly defaultTimeoutMs?: number;
  readonly tokenProvider?: AuthTokenProvider;
  readonly languageProvider?: () => AppLanguage;
}

export class TypedApiClient {
  private readonly getBaseUrl: () => string;
  private readonly defaultTimeoutMs: number;
  private tokenProvider: AuthTokenProvider;
  private languageProvider: () => AppLanguage;

  public constructor(config: ApiClientConfig = {}) {
    this.getBaseUrl = config.baseUrlProvider ?? (() => publicConfig.apiBaseUrl);
    this.defaultTimeoutMs = config.defaultTimeoutMs ?? publicConfig.apiTimeoutMs;
    this.tokenProvider = config.tokenProvider ?? (() => secureTokenStorage.getAuthToken());
    this.languageProvider = config.languageProvider ?? (() => 'en');
  }

  public setTokenProvider(provider: AuthTokenProvider): void {
    this.tokenProvider = provider;
  }

  private async lectureDownload(lectureId: string, artifactId: string) {
    const baseUrl = this.getBaseUrl();
    const token = await this.tokenProvider();
    if (!token || !isApiBaseUrlConfigured({ ...publicConfig, apiBaseUrl: baseUrl })) throw new Error('Authenticated download unavailable.');
    const path = `/api/v1/lectures/${encodeURIComponent(lectureId)}/assets/${encodeURIComponent(artifactId)}/download`;
    return { url: buildUrl(baseUrl, path), headers: { Authorization: `Bearer ${token}` } };
  }

  public async downloadLectureBlob(lectureId: string, artifactId: string): Promise<Blob> {
    const { url, headers } = await this.lectureDownload(lectureId, artifactId);
    const response = await fetch(url, { headers, cache: 'no-store' });
    if (!response.ok) throw new Error('Asset download failed.');
    return response.blob();
  }

  public async downloadLectureAsset(lectureId: string, artifactId: string, destination: string): Promise<string> {
    const { url, headers } = await this.lectureDownload(lectureId, artifactId);
    const result = await FileSystem.downloadAsync(url, destination, { headers });
    if (result.status !== 200) {
      await FileSystem.deleteAsync(destination, { idempotent: true });
      throw new Error('Asset download failed.');
    }
    return result.uri;
  }

  private missingConfiguration(language = this.languageProvider()): ApiClientError {
    appLogger.warn('[MasariApi] api_not_configured');
    return new ApiClientError({ message: requestFailureMessage(language), status: 0, code: 'api_not_configured' });
  }

  public setLanguageProvider(provider: () => AppLanguage): void {
    this.languageProvider = provider;
  }

  public async request<TResponse, TBody = unknown>(
    path: string,
    options: ApiRequestOptions<TBody> = {},
  ): Promise<TResponse> {
    const baseUrl = this.getBaseUrl().replace(/\/+$/, '');
    if (!isApiBaseUrlConfigured({ ...publicConfig, apiBaseUrl: baseUrl })) {
      throw this.missingConfiguration(options.appLanguage);
    }

    const method = options.method ?? 'GET';
    const appLanguage = options.appLanguage ?? this.languageProvider();
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Accept-Language': appLanguage === 'ar' ? 'ar-AE,ar;q=0.9' : 'en-AE,en;q=0.9',
      ...options.headers,
    };

    if (options.correlationId) {
      headers['X-Correlation-ID'] = options.correlationId;
    }

    if (!options.skipAuth) {
      const token = await this.tokenProvider();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    let serializedBody: BodyInit | undefined;
    if (options.body !== undefined) {
      if (isFormData) {
        serializedBody = options.body as unknown as FormData;
      } else {
        headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
        serializedBody = JSON.stringify(options.body);
      }
    }

    const timeoutController = new AbortController();
    const onExternalAbort = (): void => timeoutController.abort();
    options.signal?.addEventListener('abort', onExternalAbort);
    if (options.signal?.aborted) timeoutController.abort();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);

    try {
      const response = await fetch(buildUrl(baseUrl, path, options.query), {
        method,
        headers,
        body: serializedBody,
        signal: timeoutController.signal,
      });

      const responseCorrelationId = response.headers.get('x-correlation-id') ?? undefined;
      const contentType = response.headers.get('content-type') ?? '';
      const isJson = contentType.includes('application/json');
      const parsedBody: unknown =
        response.status === 204 ? undefined : isJson ? await response.json() : await response.text();

      if (!response.ok) {
        if (isApiErrorEnvelope(parsedBody)) {
          throw new ApiClientError({
            message: parsedBody.error.message,
            status: response.status,
            code: parsedBody.error.code,
            payload: parsedBody.error,
            correlationId: responseCorrelationId,
          });
        }
        throw new ApiClientError({
          message: `Request failed with HTTP ${response.status}.`,
          status: response.status,
          code: 'http_error',
          correlationId: responseCorrelationId,
        });
      }

      return parsedBody as TResponse;
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new ApiClientError({
          message: 'Request timed out or was cancelled.',
          status: 408,
          code: 'request_timeout',
        });
      }
      throw new ApiClientError({
        message: 'Network request failed.',
        status: 0,
        code: 'network_error',
      });
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  /**
   * Native multipart file upload backed by `expo-file-system/legacy` (`uploadAsync` -> OkHttp on Android,
   * URLSession on iOS). Bypasses React Native JS `fetch` + `FormData` Android serialization/file-URI
   * failures that previously caused client-side `"Network request failed."` before reaching Cloud Run.
   */
  public async uploadMultipart<TResponse>(
    path: string,
    options: MultipartUploadOptions,
  ): Promise<TResponse> {
    const baseUrl = this.getBaseUrl().replace(/\/+$/, '');
    if (!isApiBaseUrlConfigured({ ...publicConfig, apiBaseUrl: baseUrl })) {
      throw this.missingConfiguration(options.appLanguage);
    }

    if (Platform.OS === 'web') {
      if (!/^(blob:|data:)/i.test(options.fileUri)) {
        throw new ApiClientError({ status: 422, code: 'file_missing', message: 'Select a local file to upload.' });
      }
      const response = await fetch(options.fileUri);
      if (!response.ok) throw new ApiClientError({ status: 422, code: 'file_missing', message: 'Could not read the selected file.' });
      const blob = await response.blob();
      const limit = options.maxBytes ?? 10 * 1024 * 1024;
      if (!blob.size) throw new ApiClientError({ status: 422, code: 'file_missing', message: 'The selected file is empty.' });
      if (blob.size > limit) throw new ApiClientError({ status: 413, code: 'file_too_large', message: options.appLanguage === 'ar' ? `يتجاوز حجم الملف الحد المسموح به (${limit / (1024 * 1024)} ميغابايت).` : `The file exceeds the ${limit / (1024 * 1024)} MB upload limit.` });
      const form = new FormData();
      form.append(options.fieldName, blob.slice(0, blob.size, options.mimeType), options.filename ?? 'upload');
      for (const [key, value] of Object.entries(options.parameters ?? {})) form.append(key, value);
      return this.request<TResponse>(path, { method: 'POST', appLanguage: options.appLanguage, timeoutMs: options.timeoutMs ?? 90_000, body: form });
    }

    const normalizedUri =
      options.fileUri.startsWith('file://') ||
      options.fileUri.startsWith('content://')
        ? options.fileUri
        : `file://${options.fileUri}`;

    // Verify local file readability & size before sending over the network.
    const maxBytes = options.maxBytes ?? 10 * 1024 * 1024;
    let fileSizeBytes = 0;
    try {
      const info = await FileSystem.getInfoAsync(normalizedUri);
      if (!info.exists) {
        throw new ApiClientError({
          message: 'The selected file could not be read from device storage.',
          status: 422,
          code: 'file_missing',
        });
      }
      if ('size' in info && typeof info.size === 'number') {
        fileSizeBytes = info.size;
        if (fileSizeBytes <= 0) {
          throw new ApiClientError({
            message: 'The selected file is empty.',
            status: 422,
            code: 'file_missing',
          });
        }
        if (fileSizeBytes > maxBytes) {
          throw new ApiClientError({
            message: options.appLanguage === 'ar' ? `يتجاوز حجم الملف الحد المسموح به (${maxBytes / (1024 * 1024)} ميغابايت).` : `The file exceeds the ${maxBytes / (1024 * 1024)} MB upload limit.`,
            status: 413,
            code: 'file_too_large',
          });
        }
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }
      // Some Android content:// providers omit stat size; proceed to native stream upload.
    }

    const appLanguage = options.appLanguage ?? this.languageProvider();
    const timeoutMs = options.timeoutMs ?? 90_000;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Accept-Language': appLanguage === 'ar' ? 'ar-AE,ar;q=0.9' : 'en-AE,en;q=0.9',
    };

    const token = await this.tokenProvider();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const targetUrl = buildUrl(baseUrl, path);
    appLogger.info(
      `[MasariUpload] multipart_started path=${path} field=${options.fieldName} mime=${options.mimeType} bytes=${fileSizeBytes} auth=${Boolean(token)}`,
    );

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    try {
      const uploadTask = FileSystem.createUploadTask(targetUrl, normalizedUri, {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: options.fieldName,
        mimeType: options.mimeType,
        parameters: options.parameters,
        headers,
      });

      const uploadPromise = uploadTask.uploadAsync();
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          void uploadTask.cancelAsync().catch(() => undefined);
          reject(
            new ApiClientError({
              message: 'Upload timed out before receiving a server response.',
              status: 408,
              code: 'request_timeout',
            }),
          );
        }, timeoutMs);
      });

      const result = await Promise.race([uploadPromise, timeoutPromise]);
      if (!result) throw new ApiClientError({ message: 'Upload was cancelled.', status: 408, code: 'request_timeout' });

      appLogger.info(
        `[MasariUpload] multipart_completed path=${path} status=${result.status}`,
      );

      let parsedBody: unknown = undefined;
      if (result.body && result.body.trim().length > 0) {
        try {
          parsedBody = JSON.parse(result.body);
        } catch {
          parsedBody = result.body;
        }
      }

      if (result.status < 200 || result.status >= 300) {
        if (isApiErrorEnvelope(parsedBody)) {
          throw new ApiClientError({
            message: parsedBody.error.message,
            status: result.status,
            code: parsedBody.error.code,
            payload: parsedBody.error,
          });
        }
        throw new ApiClientError({
          message: `Upload failed with HTTP ${result.status}.`,
          status: result.status,
          code: result.status === 401 ? 'unauthorized' : 'http_error',
        });
      }

      return parsedBody as TResponse;
    } catch (error) {
      if (error instanceof ApiClientError) {
        appLogger.warn(
          `[MasariUpload] multipart_api_error path=${path} status=${error.status} code=${error.code}`,
        );
        throw error;
      }
      appLogger.warn(
        `[MasariUpload] multipart_transport_error path=${path} error=${error instanceof Error ? error.name : 'unknown'}`,
      );
      throw new ApiClientError({
        message: 'Unable to connect. Check your internet connection.',
        status: 0,
        code: 'network_error',
      });
    } finally {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
    }
  }
}

export const apiClient = new TypedApiClient();
