import assert from 'node:assert/strict';
import { it } from 'node:test';
import { optionQuestion } from '../features/guidance/visualQuestions.ts';

it('refers to the same numbered branches in English and Arabic without sorting by role', () => {
  assert.match(optionQuestion(['Writer', 'Artist', 'Designer'], 'en'), /1 \(Writer\), 2 \(Artist\) or 3 \(Designer\)\?$/);
  assert.match(optionQuestion(['مهندس', 'مصمم'], 'ar'), /١ \(مهندس\) أم ٢ \(مصمم\)؟$/);
});
