/**
 * Namespaced storage keys separating hardware-backed SecureStore credentials
 * from non-sensitive AsyncStorage UI preferences.
 *
 * SECURITY RULE: Never store authentication tokens or sensitive user material
 * under ASYNC_PREFERENCE_KEYS.
 */
export const SECURE_STORE_KEYS = {
  AUTH_ID_TOKEN: 'cc_secure.auth_id_token',
  AUTH_SESSION_META: 'cc_secure.auth_session_meta',
  FIREBASE_KEYS_MANIFEST: 'cc_secure.fb_keys_manifest',
} as const;

export const ASYNC_PREFERENCE_KEYS = {
  APP_LANGUAGE: '@career_compass/pref_app_language',
  THEME_MODE: '@career_compass/pref_theme_mode',
} as const;
