export function browserLiveHandshake(raw: string, authorization: string | undefined, origin: string) {
  const url = new URL(raw), site = new URL(origin);
  if (url.host !== site.host || url.protocol !== (site.protocol === 'https:' ? 'wss:' : 'ws:') || url.username || url.password) throw new Error('Live calls require the same-origin TawteenPro gateway.');
  if (/^\/api\/v1\/interviews\/[\w-]+\/call$/.test(url.pathname)) return { url: url.href, protocols: ['masari-live'] };
  if (!/^\/api\/v1\/(onboarding\/live|guidance\/threads\/[\w-]+\/live)$/.test(url.pathname) || !authorization?.match(/^Bearer [\w.-]+$/)) throw new Error('Sign in to start a live call.');
  url.searchParams.delete('ticket');
  return { url: url.href, protocols: ['masari-live', `bearer.${authorization.slice(7)}`] };
}
