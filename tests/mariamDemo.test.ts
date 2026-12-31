import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MARIAM_DEMO_PROFILE,
  MARIAM_DEMO_STORAGE_KEY,
  mariamDemoRepository,
} from '../features/home/mariamDemo.ts';

test('MARIAM_DEMO_PROFILE matches predefined Dr. D demo persona', () => {
  assert.equal(MARIAM_DEMO_PROFILE.name, 'Mariam');
  assert.equal(MARIAM_DEMO_PROFILE.age, 17);
  assert.equal(MARIAM_DEMO_PROFILE.education, 'Grade 12');
  assert.equal(MARIAM_DEMO_PROFILE.emirate, 'Ras Al Khaimah');
  assert.deepEqual(MARIAM_DEMO_PROFILE.interests, ['Biology', 'Computers']);
  assert.equal(MARIAM_DEMO_PROFILE.familyExpectation, 'Government job');
  assert.equal(MARIAM_DEMO_PROFILE.maxCommuteMinutes, 30);
  assert.equal(MARIAM_DEMO_PROFILE.careerPreference, 'Health Data');
});

test('start and reset only modify isolated Mariam demo key and preserve real user data', async () => {
  const store = new Map<string, string>();
  store.set('masari.student.registration.v1', '{"activeDraftEmail":"real@example.ae"}');
  store.set('masari.parent.portal.v1', '{"invitations":[{"inviteCode":"MSR-REAL1"}]}');

  const repo = mariamDemoRepository({
    getItem: async (k) => store.get(k) ?? null,
    setItem: async (k, v) => {
      store.set(k, v);
    },
  });

  const initial = await repo.load();
  assert.equal(initial.active, false);
  assert.equal(initial.startedAt, null);

  const started = await repo.start('2027-01-01T00:00:00Z');
  assert.equal(started.active, true);
  assert.equal(started.startedAt, '2027-01-01T00:00:00Z');
  assert.ok(store.has(MARIAM_DEMO_STORAGE_KEY));

  const reset = await repo.reset();
  assert.equal(reset.active, false);
  assert.equal(reset.startedAt, null);

  // Real student & parent data remain completely untouched
  assert.equal(
    store.get('masari.student.registration.v1'),
    '{"activeDraftEmail":"real@example.ae"}',
  );
  assert.equal(
    store.get('masari.parent.portal.v1'),
    '{"invitations":[{"inviteCode":"MSR-REAL1"}]}',
  );
});
