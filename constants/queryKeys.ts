/**
 * Root TanStack Query key namespaces reserved for future domain slices.
 */
export const QUERY_KEYS = {
  health: ['system', 'health'] as const,
  authSession: ['auth', 'session'] as const,
  languagePreferences: ['preferences', 'language'] as const,
} as const;
