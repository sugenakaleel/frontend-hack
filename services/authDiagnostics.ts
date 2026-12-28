import {
  isApiBaseUrlConfigured,
  isFirebaseClientConfigured,
  isGoogleOAuthClientConfigured,
  isValidGoogleOAuthClientId,
  publicConfig,
  type PublicAppConfig,
} from '../config/env.ts';
import {
  extractGoogleProjectNumber,
  resolveGoogleOAuthPlan,
} from './googleOAuthCore.ts';

export const VERIFIED_BACKEND_FIREBASE_PROJECT_ID = 'gen-lang-client-07927116-97820';

export interface DevAuthDiagnosticChecks {
  readonly apiBaseUrlConfigured: boolean;
  readonly backendReachable: boolean;
  readonly healthEndpointResponds: boolean;
  readonly authEndpointExists: boolean;
  readonly firebaseConfigured: boolean;
  readonly googleOAuthConfigured: boolean;
  readonly redirectUriConfigured: boolean;
  readonly firebaseProjectMatchesBackend: boolean;
}

export interface DevAuthDiagnosticsReport {
  readonly skippedInProduction: boolean;
  readonly allPassed: boolean;
  readonly platform: string;
  readonly checks: DevAuthDiagnosticChecks;
  readonly resolvedRedirectUri: string | null;
  readonly firebaseProjectId: string | null;
  readonly issues: readonly string[];
}

export interface RunDevAuthDiagnosticsOptions {
  readonly isDev?: boolean;
  readonly config?: PublicAppConfig;
  readonly platform?: 'android' | 'ios' | string;
  readonly registeredSchemes?: readonly string[];
  readonly expectedBackendFirebaseProjectId?: string;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

async function fetchJsonWithTimeout(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<{ readonly status: number; readonly data: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const contentType = response.headers.get('content-type') ?? '';
    const data: unknown = contentType.includes('application/json')
      ? await response.json()
      : null;
    return { status: response.status, data };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Development-only diagnostic verifying backend reachability, health/readiness endpoints,
 * OpenAPI presence of `/api/v1/auth/google/session` (without calling it unauthenticated),
 * Firebase & Google OAuth configuration, native redirect URI scheme registration, and
 * Firebase project ID alignment with the FastAPI backend. Never logs or returns secrets.
 */
export async function runDevAuthAndBackendDiagnostics(
  options: RunDevAuthDiagnosticsOptions = {},
): Promise<DevAuthDiagnosticsReport> {
  const config = options.config ?? publicConfig;
  const platform = options.platform ?? 'android';
  const runtimeDevFlag =
    options.isDev ??
    (typeof __DEV__ !== 'undefined' ? Boolean(__DEV__) : config.appEnv !== 'production');

  if (!runtimeDevFlag && config.appEnv === 'production') {
    return {
      skippedInProduction: true,
      allPassed: false,
      platform,
      checks: {
        apiBaseUrlConfigured: false,
        backendReachable: false,
        healthEndpointResponds: false,
        authEndpointExists: false,
        firebaseConfigured: false,
        googleOAuthConfigured: false,
        redirectUriConfigured: false,
        firebaseProjectMatchesBackend: false,
      },
      resolvedRedirectUri: null,
      firebaseProjectId: null,
      issues: ['Diagnostics are disabled in production builds.'],
    };
  }

  const issues: string[] = [];
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10000;
  const expectedProjectId =
    options.expectedBackendFirebaseProjectId ?? VERIFIED_BACKEND_FIREBASE_PROJECT_ID;

  const apiBaseUrlConfigured = isApiBaseUrlConfigured(config);
  if (!apiBaseUrlConfigured) {
    issues.push('EXPO_PUBLIC_API_BASE_URL is missing or invalid.');
  }

  const firebaseConfigured = isFirebaseClientConfigured(config);
  if (!firebaseConfigured) {
    issues.push('Firebase public client configuration is incomplete.');
  }

  const googleOAuthConfigured = isGoogleOAuthClientConfigured(platform, config);
  if (!googleOAuthConfigured) {
    issues.push(platform === 'web'
      ? 'Firebase browser configuration, including the auth domain, is incomplete.'
      : `Google OAuth client ID for platform "${platform}" is missing or invalid.`);
  }

  const oauthPlan = resolveGoogleOAuthPlan({ platform, config });
  let redirectUriConfigured = oauthPlan.ok;
  let resolvedRedirectUri: string | null = oauthPlan.ok ? oauthPlan.plan.redirectUri : null;

  if (!oauthPlan.ok) {
    issues.push(oauthPlan.message);
  } else if (options.registeredSchemes && options.registeredSchemes.length > 0) {
    if (!options.registeredSchemes.includes(oauthPlan.plan.reversedScheme)) {
      redirectUriConfigured = false;
      issues.push(
        `Native URL scheme "${oauthPlan.plan.reversedScheme}" is not registered in app configuration.`,
      );
    }
  }

  let backendReachable = false;
  let healthEndpointResponds = false;
  let backendAuthConfigured = false;
  let authEndpointExists = false;

  if (apiBaseUrlConfigured) {
    const baseUrl = config.apiBaseUrl.replace(/\/+$/, '');
    try {
      const healthRes = await fetchJsonWithTimeout(
        `${baseUrl}/api/v1/health`,
        fetchImpl,
        timeoutMs,
      );
      backendReachable = healthRes.status > 0;
      const healthObj =
        typeof healthRes.data === 'object' && healthRes.data !== null
          ? (healthRes.data as Record<string, unknown>)
          : null;
      if (healthRes.status === 200 && healthObj?.ok === true) {
        healthEndpointResponds = true;
      } else {
        issues.push(`GET /api/v1/health returned status ${healthRes.status}.`);
      }
    } catch {
      issues.push('Unable to reach backend GET /api/v1/health over HTTPS.');
    }

    if (backendReachable) {
      try {
        const readyRes = await fetchJsonWithTimeout(
          `${baseUrl}/api/v1/health/ready`,
          fetchImpl,
          timeoutMs,
        );
        const readyObj =
          typeof readyRes.data === 'object' && readyRes.data !== null
            ? (readyRes.data as Record<string, unknown>)
            : null;
        const checksObj =
          readyObj && typeof readyObj.checks === 'object' && readyObj.checks !== null
            ? (readyObj.checks as Record<string, unknown>)
            : null;
        const blockers = Array.isArray(readyObj?.production_blockers)
          ? readyObj.production_blockers
          : [];
        backendAuthConfigured =
          readyRes.status === 200 &&
          checksObj?.authentication_configured === true &&
          !blockers.includes('firebase_project_id_unset');
        if (!backendAuthConfigured) {
          issues.push('Backend /api/v1/health/ready reported authentication is not ready.');
        }
      } catch {
        issues.push('Unable to query backend GET /api/v1/health/ready.');
      }

      try {
        const openApiRes = await fetchJsonWithTimeout(
          `${baseUrl}/api/v1/openapi.json`,
          fetchImpl,
          timeoutMs,
        );
        const specObj =
          typeof openApiRes.data === 'object' && openApiRes.data !== null
            ? (openApiRes.data as Record<string, unknown>)
            : null;
        const pathsObj =
          specObj && typeof specObj.paths === 'object' && specObj.paths !== null
            ? (specObj.paths as Record<string, unknown>)
            : null;
        const googleSessionRoute =
          pathsObj &&
          typeof pathsObj['/api/v1/auth/google/session'] === 'object' &&
          pathsObj['/api/v1/auth/google/session'] !== null
            ? (pathsObj['/api/v1/auth/google/session'] as Record<string, unknown>)
            : null;
        const revokeRoute =
          pathsObj &&
          typeof pathsObj['/api/v1/auth/revoke'] === 'object' &&
          pathsObj['/api/v1/auth/revoke'] !== null
            ? (pathsObj['/api/v1/auth/revoke'] as Record<string, unknown>)
            : null;

        authEndpointExists =
          openApiRes.status === 200 &&
          Boolean(googleSessionRoute?.post) &&
          Boolean(revokeRoute?.post);
        if (!authEndpointExists) {
          issues.push(
            'OpenAPI specification did not advertise POST /api/v1/auth/google/session and POST /api/v1/auth/revoke.',
          );
        }
      } catch {
        issues.push('Unable to verify authentication routes via GET /api/v1/openapi.json.');
      }
    }
  }

  const projectMatchesExpected =
    firebaseConfigured && config.firebase.projectId === expectedProjectId;
  const senderMatchesOAuth =
    !oauthPlan.ok ||
    !config.firebase.messagingSenderId ||
    config.firebase.messagingSenderId === oauthPlan.plan.projectNumber;
  const webClientMatchesSender =
    !isValidGoogleOAuthClientId(config.googleOAuth.webClientId) ||
    !config.firebase.messagingSenderId ||
    extractGoogleProjectNumber(config.googleOAuth.webClientId) ===
      config.firebase.messagingSenderId;

  const firebaseProjectMatchesBackend =
    projectMatchesExpected &&
    senderMatchesOAuth &&
    webClientMatchesSender &&
    backendAuthConfigured;

  if (!projectMatchesExpected) {
    issues.push(
      `Firebase projectId "${config.firebase.projectId || '(empty)'}" does not match backend Firebase Admin project "${expectedProjectId}".`,
    );
  }
  if (!senderMatchesOAuth || !webClientMatchesSender) {
    issues.push(
      'Google OAuth client project number does not match EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID.',
    );
  }

  const checks: DevAuthDiagnosticChecks = {
    apiBaseUrlConfigured,
    backendReachable,
    healthEndpointResponds,
    authEndpointExists,
    firebaseConfigured,
    googleOAuthConfigured,
    redirectUriConfigured,
    firebaseProjectMatchesBackend,
  };

  const allPassed = Object.values(checks).every(Boolean);

  return {
    skippedInProduction: false,
    allPassed,
    platform,
    checks,
    resolvedRedirectUri,
    firebaseProjectId: config.firebase.projectId || null,
    issues,
  };
}
