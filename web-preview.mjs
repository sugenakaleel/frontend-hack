import http from 'node:http';
import https from 'node:https';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import serveStatic from 'serve-static';

const port = 4173;
const origin = `http://localhost:${port}`;
const upstream = new URL(process.env.EXPO_PUBLIC_API_BASE_URL);
if (upstream.protocol !== 'https:' || upstream.username || upstream.password || upstream.href !== upstream.origin + '/') {
  throw new Error('Set EXPO_PUBLIC_API_BASE_URL to the HTTPS origin of the Masari API.');
}
const require = createRequire(import.meta.url);
const build = spawnSync(process.execPath, [require.resolve('expo/bin/cli'), 'export', '--platform', 'web'], {
  stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_SAME_ORIGIN_API: '1', EXPO_PUBLIC_APP_ENV: 'development' },
});
if (build.status !== 0) process.exit(build.status ?? 1);
const assets = serveStatic(fileURLToPath(new URL('./dist/', import.meta.url)), { redirect: false });
const server = http.createServer((req, res) => {
  const fail = (status) => { if (!res.headersSent) res.writeHead(status); res.end(); };
  if (req.headers.host !== `localhost:${port}` || (req.headers.origin && req.headers.origin !== origin)) return fail(403);
  if (!req.url.startsWith('/') || req.url.startsWith('//')) return fail(400);
  const url = new URL(req.url, origin);
  if (url.origin !== origin) return fail(400);
  if (url.pathname.startsWith('/api/')) {
    const headers = {};
    for (const name of ['authorization', 'accept', 'accept-language', 'content-type', 'content-length', 'x-correlation-id', 'last-event-id']) {
      if (req.headers[name]) headers[name] = req.headers[name];
    }
    const proxy = https.request(upstream, { path: url.pathname + url.search, method: req.method, headers }, (reply) => {
      res.statusCode = reply.statusCode;
      res.setHeader('Cache-Control', 'no-store');
      for (const name of ['content-type', 'content-disposition', 'retry-after', 'x-correlation-id']) {
        if (reply.headers[name]) res.setHeader(name, reply.headers[name]);
      }
      reply.on('error', () => res.destroy());
      reply.pipe(res);
    });
    proxy.setTimeout(125000, () => proxy.destroy());
    proxy.on('error', () => fail(502));
    res.on('close', () => proxy.destroy());
    req.pipe(proxy);
    return;
  }
  if (!['GET', 'HEAD'].includes(req.method)) return fail(405);
  if (req.headers.accept?.includes('text/html') && !url.pathname.split('/').pop().includes('.')) req.url = '/index.html';
  assets(req, res, (err) => fail(err?.status ?? 404));
});
server.on('upgrade', (req, socket, head) => {
  const reject = () => socket.destroy();
  if (req.headers.host !== `localhost:${port}` || req.headers.origin !== origin || !req.url?.startsWith('/api/v1/')) return reject();
  const url = new URL(req.url, origin), protocols = req.headers['sec-websocket-protocol'];
  const call = /^\/api\/v1\/interviews\/[\w-]+\/call$/.test(url.pathname);
  const bearer = /^masari-live,\s*bearer\.([\w.-]+)$/.exec(protocols ?? '')?.[1];
  if (call ? protocols !== 'masari-live' : (!bearer || !/^\/api\/v1\/(onboarding\/live|guidance\/threads\/[\w-]+\/live)$/.test(url.pathname))) return reject();
  const relay = https.request(upstream, { path: url.pathname + url.search, headers: {
    upgrade: 'websocket', connection: 'Upgrade', 'sec-websocket-version': '13', 'sec-websocket-key': req.headers['sec-websocket-key'],
    ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
  } });
  relay.on('error', reject); socket.on('error', () => relay.destroy());
  relay.on('response', response => { response.resume(); reject(); });
  socket.on('close', () => relay.destroy());
  relay.on('upgrade', (reply, peer, rest) => {
    peer.on('error', reject); peer.on('close', reject); socket.on('close', () => peer.destroy());
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${reply.headers['sec-websocket-accept']}\r\nSec-WebSocket-Protocol: masari-live\r\n\r\n`);
    if (head.length) peer.write(head); if (rest.length) socket.write(rest);
    socket.pipe(peer).pipe(socket);
  });
  relay.end();
});
server.listen(port, '127.0.0.1', () => console.log(`Masari web preview: ${origin}`));
