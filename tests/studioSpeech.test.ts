import assert from 'node:assert/strict';
import test from 'node:test';
import { speechQueue } from '../features/learning/studioSpeech.ts';

test('playing from a lesson skips earlier transcripts and splits Arabic on word boundaries', () => {
  assert.deepEqual(speechQueue([['skip'], ['فكرة فكرة فكرة', ''], ['آخر درس']], 1, 9), [
    { chapter: 1, text: 'فكرة فكرة' }, { chapter: 1, text: 'فكرة' }, { chapter: 2, text: 'آخر درس' },
  ]);
});

test('unbroken input fits the engine limit without losing text', () => {
  assert.deepEqual(speechQueue([['abcdef']], 0, 2).map(p => p.text), ['ab', 'cd', 'ef']);
});
