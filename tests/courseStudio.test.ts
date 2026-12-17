import assert from 'node:assert/strict';
import test from 'node:test';
import { studioOptions, studioPath, videoPhase, type Generation, type StudioDraft } from '../features/learning/courseStudioModel.ts';

const run: Generation = { scope: 'course', scopeId: 'previous lesson', kind: 'quiz', title: 'Course', options: { request_key: 'key', language: 'ar', confirm_cost: true, difficulty: 'advanced', duration_minutes: 15, style: 'friendly_tutor', question: '' } };

test('course requests use the journey id; narrower scopes keep the selected id', () => {
  assert.equal(studioPath('jid', run), '/api/v1/study-journeys/jid/studio/course/jid/tools/quiz');
  assert.equal(studioPath('jid', { ...run, scope: 'module', scopeId: 'unit 2' }), '/api/v1/study-journeys/jid/studio/module/unit%202/tools/quiz');
  assert.equal(studioPath('jid', { ...run, scope: 'lesson', scopeId: 'lesson 1' }), '/api/v1/study-journeys/jid/studio/lesson/lesson%201/tools/quiz');
});

test('Studio sends only the selected format’s controls and never authorizes a provider for curriculum projections', () => {
  const draft: StudioDraft = { scope: 'module', language: 'ar', difficulty: 'advanced', style: 'exam_prep_teacher',
    duration: 15, focus: '  Practice interviews  ', aspectRatio: '9:16', includePractice: false, includeExamples: false };
  const provider = { request_key: 'k', confirm_cost: true, language: 'ar', difficulty: 'advanced', style: 'exam_prep_teacher',
    duration_minutes: 15, focus_instructions: 'Practice interviews' };
  assert.deepEqual(studioOptions('notes', draft, 'en', 'k'), { ...provider, include_examples: false });
  assert.deepEqual(studioOptions('video', draft, 'en', 'k'), { ...provider, aspect_ratio: '9:16' });
  assert.deepEqual(studioOptions('quiz', draft, 'en', 'k'), provider);
  assert.deepEqual(studioOptions('comic', draft, 'en', 'k'), { request_key: 'k', confirm_cost: false, language: 'en', include_practice: false });
});

test('video readiness requires an MP4; a failed or cancelled job overrides lecture progress', () => {
  assert.equal(videoPhase(), 'waiting');
  assert.equal(videoPhase({ lecture_status: 'completed' }), 'missing');
  assert.equal(videoPhase({ lecture_status: 'generating', job: { status: 'failed' } }), 'failed');
  assert.equal(videoPhase({ lecture_status: 'generating', job: { status: 'cancelled' } }), 'cancelled');
  assert.equal(videoPhase({ lecture_status: 'completed', final_mp4_artifact_id: 'mp4' }), 'ready');
});
