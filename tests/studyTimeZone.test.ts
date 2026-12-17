import assert from 'node:assert/strict';
import { test } from 'node:test';
import { studyTimeZone } from '../features/learning/studyTimeZone.ts';

test('new journey keeps the native Indian zone when default Intl reports an offset', () => {
  const actual = studyTimeZone(undefined, () => 'Asia/Calcutta', () => 'GMT+05:30');
  assert.ok(['Asia/Calcutta', 'Asia/Kolkata'].includes(actual));
});

test('editing preserves the saved zone; an invalid saved zone yields to the calendar', () => {
  assert.equal(studyTimeZone('America/New_York', () => 'Asia/Dubai'), 'America/New_York');
  assert.equal(studyTimeZone('Etc/Unknown', () => 'Asia/Dubai'), 'Asia/Dubai');
});

test('unusable calendar falls through to Intl; offsets, unknown IDs and failures end at UTC', () => {
  const unavailable = () => { throw new Error('Calendar unavailable'); };
  assert.equal(studyTimeZone(undefined, unavailable, () => 'Europe/Paris'), 'Europe/Paris');
  for (const id of ['', 'Etc/Unknown', 'GMT+05:30', '+0530', 'UTC-04', 'Asia/Imaginary']) {
    assert.equal(studyTimeZone(undefined, () => id, () => id), 'UTC');
  }
  assert.equal(studyTimeZone(undefined, () => null, unavailable), 'UTC');
});
