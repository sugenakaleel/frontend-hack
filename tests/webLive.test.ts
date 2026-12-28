import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { browserLiveHandshake } from '../services/browserLiveSocket.ts';

const origin = 'https://masari.example';
test('browser live sockets keep credentials out of URLs and preserve first-frame interview auth', () => {
  const onboarding = browserLiveHandshake('wss://masari.example/api/v1/onboarding/live?mode=onboarding&ticket=private', 'Bearer user.test', origin);
  assert.equal(onboarding.url, 'wss://masari.example/api/v1/onboarding/live?mode=onboarding');
  assert.deepEqual(onboarding.protocols, ['masari-live', 'bearer.user.test']);
  assert.deepEqual(browserLiveHandshake('wss://masari.example/api/v1/interviews/a/call', undefined, origin).protocols, ['masari-live']);
  assert.throws(() => browserLiveHandshake('wss://elsewhere.example/api/v1/onboarding/live', 'Bearer user.test', origin));
  assert.throws(() => browserLiveHandshake('wss://masari.example/api/v1/guidance/threads/a/live', undefined, origin));
});
test('microphone worklet emits 20ms PCM frames at browser input rates', () => {
  for (const rate of [44100, 48000]) {
    const chunks: Int16Array[] = [];
    let capture!: { process(inputs: Float32Array[][]): boolean };
    vm.runInNewContext(readFileSync(new URL('../public/masari-pcm.js', import.meta.url), 'utf8'), {
      sampleRate: rate, AudioWorkletProcessor: class { port = { postMessage(chunk: Int16Array) { chunks.push(chunk); } }; },
      registerProcessor(_: string, Processor: new () => typeof capture) { capture = new Processor(); },
    });
    for (let n = 0; n < rate; n += 128) capture.process([[new Float32Array(Math.min(128, rate-n)).fill(0.5)]]);
    assert.equal(chunks.length, 50); assert.ok(chunks.every(chunk => chunk.length === 320 && chunk.every(n => n === 16384)));
  }
});
