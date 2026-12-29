import assert from 'node:assert/strict';
import test from 'node:test';
import { appendTurn, citationRoute, chatError, turnSources } from '../features/learning/courseChatModel.ts';

test('legacy lesson and material citations navigate inside the current course', () => {
  const legacy = { id: 'turn', question: 'why?', answer: 'example', source_topic: 'lesson' };
  const [lesson] = turnSources(legacy, true);
  assert.ok(lesson);
  assert.deepEqual(citationRoute('course', lesson), { pathname: '/(app)/learning-lesson', params: { jid: 'course', tid: 'lesson' } });
  const material = { type: 'material' as const, id: 'note', label: 'ملاحظاتي' };
  assert.deepEqual(turnSources({ ...legacy, citations: [material] }, true), [material]);
  assert.deepEqual(citationRoute('course', material), { pathname: '/(app)/study-material', params: { jid: 'course', mid: 'note', title: 'ملاحظاتي' } });
  assert.deepEqual(turnSources({ ...legacy, source_topic: null }, false), []);
});

test('a follow-up keeps loaded history and cursors intact and is not duplicated', () => {
  const turn = { id: 'new', question: 'why?', answer: 'because', source_topic: null };
  const older = { turns: [{ ...turn, id: 'first' }], before: null };
  const pages = appendTurn([{ turns: [{ ...turn, id: 'previous' }], before: 'cursor' }, older], turn);
  assert.deepEqual(pages[0]?.turns.map(t => t.id), ['previous', 'new']);
  assert.equal(pages[0]?.before, 'cursor');
  assert.equal(pages[1], older);
  assert.equal(appendTurn(pages, turn), pages);
});

test('shows distinct recovery advice for auth, missing route and provider failures', () => {
  assert.equal(chatError(404, false), 'Something went wrong. Please try again in a moment.');
  assert.equal(chatError(404, true), 'تعذّر إكمال الطلب الآن. يُرجى المحاولة بعد قليل.');
  assert.match(chatError(401, false), /Sign in/);
  assert.match(chatError(502, false), /without AI/);
  assert.match(chatError(504, true), /دون ذكاء اصطناعي/);
});
