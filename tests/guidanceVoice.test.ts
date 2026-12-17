import assert from 'node:assert/strict';
import { it } from 'node:test';
import { GuidanceVoiceSession, initialVoiceState, type VoiceTurn } from '../features/guidance/guidanceVoiceSession.ts';
import type { LiveAudioEngineAdapter, MinimalWebSocketLike } from '../services/geminiLiveCallClient.ts';

function setup(persist: (t: VoiceTurn) => Promise<unknown>, permission = true) {
  let stopped = 0, played = '', state = initialVoiceState, links = 0, removed = 0;
  const sent: string[] = [];
  let mic: Parameters<LiveAudioEngineAdapter['onMicPcmChunk']>[0] = () => {};
  const sub = () => ({ remove: () => { removed++; } });
  const socket: MinimalWebSocketLike = { readyState: 1, onopen: null, onmessage: null, onclose: null, onerror: null,
    send: data => sent.push(data), close() {} };
  const audio: LiveAudioEngineAdapter = { isAvailable: () => true, requestMicrophonePermission: async () => permission,
    startDuplexSessionAsync: async () => true, stopDuplexSessionAsync: async () => { stopped++; return true; },
    setMuted: () => true, flushPlayback: () => true, enqueuePcmPlayback: data => { played = data; return true; },
    onMicPcmChunk: cb => { mic = cb; return sub(); }, onAudioError: sub, onPlaybackState: sub };
  const session = new GuidanceVoiceSession({ audio, connect: async () => { links++; return socket; },
    makeId: () => 'stable-id', update: next => { state = next; }, persist });
  const emit = (type: string, data = {}) => socket.onmessage?.({ data: JSON.stringify({ type, ...data }) });
  return { session, emit, say: () => mic({ data: 'AAAA', sampleRate: 16000, rmsLevel: 0.5 }),
    info: () => ({ stopped, played, state, links, removed, sent }) };
}

it('waits for ready, streams microphone and playback, and mutes capture', async () => {
  const h = setup(async () => {});
  await h.session.start(); h.say(); assert.equal(h.info().sent.length, 0);
  h.emit('ready'); h.say(); h.emit('audio', { data: 'AQI=' });
  h.session.mute(); h.say();
  assert.deepEqual(h.info().sent.map(x => JSON.parse(x).type), ['audio', 'mute']);
  assert.equal(h.info().played, 'AQI=');
  await h.session.finish(); assert.equal(h.info().stopped, 1); assert.equal(h.info().removed, 3);
});

it('does not mix interrupted turns and retries failed writes with the same ID on exit', async () => {
  const turns: VoiceTurn[] = [];
  const h = setup(async t => { turns.push(t); if (turns.length === 1) throw new Error('offline'); });
  await h.session.start(); h.emit('ready');
  h.emit('transcript', { role: 'user', text: 'unfinished' }); h.emit('interrupted'); h.emit('turn_complete');
  h.emit('transcript', { role: 'user', text: 'Next?' });
  h.emit('transcript', { role: 'assistant', text: 'Try' }); h.emit('transcript', { role: 'assistant', text: ' this.' });
  h.emit('turn_complete'); h.emit('turn_complete');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.info().state.status, 'unsaved');
  assert.equal(await h.session.finish(), true);
  const expected = { user_text: 'Next?', assistant_text: 'Try this.', turn_id: 'stable-id' };
  assert.deepEqual(turns, [expected, expected]);
});

it('keeps the exchange already transcribed when switching to text before turn_complete', async () => {
  const turns: VoiceTurn[] = [];
  const h = setup(async turn => { turns.push(turn); });
  await h.session.start(); h.emit('ready');
  h.emit('transcript', { role: 'user', text: 'Where do I start?' });
  h.emit('transcript', { role: 'assistant', text: 'Try a short course.' });
  assert.equal(await h.session.finish(), true);
  assert.deepEqual(turns, [{ user_text: 'Where do I start?', assistant_text: 'Try a short course.', turn_id: 'stable-id' }]);
});

it('refuses the transport without microphone permission', async () => {
  const h = setup(async () => {}, false);
  await h.session.start(); assert.equal(h.info().state.status, 'denied'); assert.equal(h.info().links, 0);
});
