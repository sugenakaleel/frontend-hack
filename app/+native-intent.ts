/**
 * Intercepts native OAuth 2.0 callback deep links (`com.googleusercontent.apps.*:/oauthredirect`)
 * so `expo-auth-session` / `expo-web-browser` completes the PKCE authorization-code exchange
 * without Expo Router navigating away from the login screen to `+not-found`.
 */
export function redirectSystemPath({
  path,
  initial,
}: {
  readonly path: string;
  readonly initial: boolean;
}): string | null {
  if (
    typeof path === 'string' &&
    (path.includes('oauthredirect') ||
      path.startsWith('com.googleusercontent.apps.'))
  ) {
    return initial ? '/(auth)/login' : null;
  }
  return path;
}
