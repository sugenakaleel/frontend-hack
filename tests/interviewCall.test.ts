import assert from 'node:assert/strict';
import { it } from 'node:test';
import { InterviewCallSession, initialCallState, interviewCallUrl } from '../features/interview/interviewCallSession.ts';
import type { LiveAudioEngineAdapter, MinimalWebSocketLike } from '../services/geminiLiveCallClient.ts';

import { openLocalCamera } from '../features/interview/localCameraStream.ts';

it('releases a browser camera even if permission arrives after the interview closes', async () => {
  for (const closeWhileWaiting of [false, true]) {
    let attached = 0, stopped = 0;
    let grant!: (stream: MediaStream) => void;
    const close = openLocalCamera(() => new Promise(resolve => { grant = resolve; }), () => { attached++; }, () => assert.fail('unexpected camera error'));
    await Promise.resolve();
    if (closeWhileWaiting) close();
    grant({ getTracks: () => [{ stop: () => { stopped++; } }] } as unknown as MediaStream);
    await new Promise(resolve => setImmediate(resolve));
    if (!closeWhileWaiting) close();
    assert.equal(attached, closeWhileWaiting ? 0 : 1);
    assert.equal(stopped, 1);
  }
});

function setup(permission = async () => true) {
  let state = initialCallState, starts = 0, stops = 0, removed = 0, flushed = 0, completed = 0, connected = 0;
  const sent: unknown[] = [], played: unknown[] = [];
  let mic: Parameters<LiveAudioEngineAdapter['onMicPcmChunk']>[0] = () => {};
  let playback: Parameters<LiveAudioEngineAdapter['onPlaybackState']>[0] = () => {};
  const sub = () => ({ remove: () => { removed++; } });
  const ws: MinimalWebSocketLike = { readyState: 1, onopen: null, onclose: null, onmessage: null, onerror: null,
    send: value => { sent.push(JSON.parse(value)); }, close() {} };
  const audio: LiveAudioEngineAdapter = { isAvailable: () => true, requestMicrophonePermission: permission,
    startDuplexSessionAsync: async () => { starts++; return true; }, stopDuplexSessionAsync: async () => { stops++; return true; },
    setMuted: () => true, flushPlayback: () => { flushed++; return true; },
    enqueuePcmPlayback: (data, rate) => { played.push([data, rate]); return true; },
    onMicPcmChunk: cb => { mic = cb; return sub(); }, onPlaybackState: cb => { playback = cb; return sub(); }, onAudioError: sub };
  const session = new InterviewCallSession({ audio, token: async () => 'credential', connect: () => { connected++; return ws; },
    update: next => { state = next; }, completed: () => { completed++; } });
  return { session, ws, sent, played, say: (sampleRate = 16000) => mic({ data: 'AAAA', sampleRate, rmsLevel: 0.2 }),
    playback: (isPlaying: boolean) => playback({ isPlaying, rmsLevel: 0.3 }),
    emit: (type: string, fields = {}) => ws.onmessage?.({ data: JSON.stringify({ type, ...fields }) }),
    info: () => ({ state, starts, stops, removed, flushed, completed, connected }) };
}

it('authenticates first; streams only ready, unmuted 16 kHz PCM, including while the interviewer speaks', async () => {
  assert.equal(interviewCallUrl('https://example.org/api-root/', 'a/b'), 'wss://example.org/api-root/api/v1/interviews/a%2Fb/call');
  const h = setup(); await h.session.start(); h.say(); h.ws.onopen?.();
  h.emit('ready'); h.emit('audio', { data: 'AQI=', rate: 24000 }); h.playback(true);
  h.emit('turn_complete'); assert.equal(h.info().state.speaking, true);
  h.say(48000); h.say(); h.session.toggleMute(); h.say();
  h.emit('interrupted'); assert.equal(h.info().flushed, 1); assert.equal(h.info().state.speaking, false);
  h.session.toggleMute(); h.say(); h.session.hangUp(); h.say();
  assert.deepEqual(h.played, [['AQI=', 24000]]);
  assert.deepEqual(h.sent, [{ type: 'auth', token: 'credential' }, { type: 'audio', data: 'AAAA' }, { type: 'audio', data: 'AAAA' }, { type: 'end' }]);
});

it('waits for the socket to open and cleans up even when the hang-up frame cannot be delivered', async () => {
  const h = setup(); Object.defineProperty(h.ws, 'readyState', { value: 0, configurable: true });
  await h.session.start(); h.say(); assert.deepEqual(h.sent, []);
  Object.defineProperty(h.ws, 'readyState', { value: 1 }); h.ws.onopen?.(); h.emit('ready');
  h.ws.send = () => { throw new Error('Socket closed concurrently'); };
  h.session.hangUp(); h.say(); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(h.sent, [{ type: 'auth', token: 'credential' }]);
  assert.equal(h.info().stops, 1); assert.equal(h.info().removed, 3);
});

it('does not open a socket or capture after permission denial or backgrounding during a permission prompt', async () => {
  const denied = setup(async () => false); await denied.session.start();
  assert.equal(denied.info().state.phase, 'denied'); assert.equal(denied.info().starts, 0);
  let allow!: (value: boolean) => void;
  const h = setup(() => new Promise(resolve => { allow = resolve; }));
  const starting = h.session.start(); h.session.pause(); allow(true); await starting;
  assert.equal(h.info().connected, 0); assert.equal(h.info().starts, 0);
});

it('disconnects without sending end on transport failure; ignores queued callbacks after completion', async () => {
  const h = setup(); await h.session.start(); h.ws.onclose?.({ code: 1006 }); h.say();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.info().stops, 1); assert.equal(h.info().removed, 3); assert.equal(h.info().state.phase, 'error');
  await h.session.start(); h.emit('ready'); const stale = h.ws.onmessage;
  h.emit('completed'); stale?.({ data: '{"type":"completed"}' }); h.say();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.info().completed, 1); assert.equal(h.info().stops, 2); assert.equal(h.info().removed, 6);
  assert.deepEqual(h.sent, Array(2).fill({ type: 'auth', token: 'credential' }));
});
