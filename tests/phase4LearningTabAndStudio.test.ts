import assert from 'node:assert/strict';
import { materialNames } from '../features/learning/materialNames.ts';
import { conceptChatRoute, conceptMap, flashcards, reportContent } from '../features/learning/resourceContent.ts';
import { canSubmitAttempt, initialAttempt, reviewQuestions, updateAttempt } from '../features/learning/quizAttempt.ts';
import { test } from 'node:test';
import {
  passportSections,
  focusOptions,
  specializationOptions,
} from '../features/learning/passportModel.ts';
import {
  taskProgress,
  topicTaskProgress,
} from '../features/learning/learningProgress.ts';

test('quiz navigation preserves edits and only enables submission on a complete last page', () => {
  const qs = [{ question_id: 'a', question: 'Choose', options: ['A', 'B'] }, { question_id: 'b', question: 'Explain' }];
  let state = updateAttempt(initialAttempt, { type: 'answer', id: 'a', value: 'A' });
  state = updateAttempt(state, { type: 'next', total: qs.length });
  state = updateAttempt(state, { type: 'answer', id: 'b', value: '  ' });
  assert.equal(canSubmitAttempt(state, qs), false);
  state = updateAttempt(state, { type: 'answer', id: 'b', value: 'Because…' });
  state = updateAttempt(state, { type: 'previous' });
  assert.equal(qs[state.index]?.question_id, 'a');
  assert.equal(state.answers.a, 'A');
  assert.equal(canSubmitAttempt(state, qs), false);
  state = updateAttempt(state, { type: 'answer', id: 'a', value: 'B' });
  state = updateAttempt(state, { type: 'next', total: qs.length });
  assert.equal(canSubmitAttempt(state, qs), true);
  assert.deepEqual(state.answers, { a: 'B', b: 'Because…' });
  assert.equal(canSubmitAttempt(initialAttempt, []), false);
});

test('post-submit review pairs feedback and answers by ID in quiz order', () => {
  const questions = ['a', 'b'].map(question_id => ({ question_id, question: `Prompt ${question_id}` }));
  const feedback = ['b', 'a'].map(question_id => ({ question_id, explanation: `Check ${question_id}` }));
  const review = reviewQuestions(questions, { a: 'First', b: 'Second' }, feedback);
  assert.deepEqual(review.map(r => [r.prompt, r.answer, r.explanation]), [
    ['Prompt a', 'First', 'Check a'], ['Prompt b', 'Second', 'Check b'],
  ]);
});

test('concept chat forwards the exact prompt and scopes only real curriculum lessons', () => {
  const modules = [{ id: 'module', topics: [{ id: 'lesson' }] }];
  const params = { id: 'course', tab: 'chat', prompt: 'العرض والطلب؟' };
  assert.deepEqual(conceptChatRoute('course', params.prompt, 'lesson', modules), { pathname: '/(app)/learning-journey', params: { ...params, topic: 'lesson' } });
  for (const topic of ['module', 'course', 'unknown']) {
    assert.deepEqual(conceptChatRoute('course', params.prompt, topic, modules).params, params);
  }
});

test('older notes remain readable and incomplete report rows do not produce blank panels', () => {
  const report = reportContent({ sections: [null, { explanation: ' Compare measured yields ', examples: ['Trial A'] }],
    glossary: [{ term: 'unpaired' }], lesson_outcomes: [null, { outcome: ' Interpret a yield curve ' }] });
  assert.deepEqual(report.sections, [{ title: '', explanation: 'Compare measured yields', steps: [], examples: ['Trial A'] }]);
  assert.deepEqual(report.glossary, []);
  assert.deepEqual(report.outcomes.map(row => row.outcome), ['Interpret a yield curve']);
});

test('flashcards preserve question/answer pairs regardless of field order and omit incomplete cards', () => {
  assert.deepEqual(flashcards([{ back: 'An audience segment', front: 'Target audience' }, { back: 'Unpaired' }]), [{ front: 'Target audience', back: 'An audience segment' }]);
});

test('mind map attaches examples by edge rather than array order and omits provider metadata', () => {
  const graph = { central_concept: 'Marketing', schema_version: 2, nodes: [
    { id: 'x', kind: 'example', label: 'Students' }, { id: 's1', kind: 'core_concept', label: 'Channels' }, { id: 's2', kind: 'core_concept', label: 'Audience' },
  ], edges: [{ source: 's2', target: 'x' }] };
  assert.deepEqual(conceptMap(graph), { title: 'Marketing', prerequisites: [], branches: [{ title: 'Channels', examples: [] }, { title: 'Audience', examples: ['Students'] }], next: [] });
});

test('a slide resource opens its individual available file formats by name', () => {
  assert.deepEqual(materialNames('slides', 'Slides', 'Variables', true), [
    { format: 'pptx', title: 'Variables.pptx' },
    { format: 'pdf', title: 'Variables.pdf' },
  ]);
  assert.deepEqual(materialNames('slides', 'Slides', 'Variables', false), [
    { format: 'pptx', title: 'Variables.pptx' },
  ]);
});

test('passport keeps current self-reports separate from future targets and archived records', () => {
  const row = {
    skill_id: 'a',
    canonical_name: 'Excel',
    proficiency_level: 'beginner',
    status: 'active',
    evidence: [],
  };
  const result = passportSections(
    [row, { ...row, status: 'archived', canonical_name: 'Valuation' }],
    {
      skills: [
        { catalogue_skill: 'excel', status: 'not_in_passport' },
        { catalogue_skill: 'Valuation', status: 'archived_from_passport' },
        { catalogue_skill: 'Forecasting', status: 'not_in_passport' },
      ],
    },
  );
  assert.deepEqual(result.current, [row]);
  assert.deepEqual(
    result.targets.map((s) => s.catalogue_skill),
    ['Valuation', 'Forecasting'],
  );
  assert.deepEqual(passportSections([], undefined), {
    current: [],
    targets: [],
  });
});

test('specializations adapt to Arabic and English careers rather than requiring software for every journey', () => {
  assert.deepEqual(
    focusOptions('الهندسة المدنية'),
    focusOptions('Civil engineering'),
  );
  assert.ok(focusOptions('Software engineering').length >= 15);
  assert.ok(focusOptions('Software engineering').includes('lld'));
  assert.ok(focusOptions('Finance').includes('valuation'));
  assert.ok(!focusOptions('Finance').includes('backend'));
  assert.ok(focusOptions('Cybersecurity').includes('defensive_monitoring'));
  assert.ok(
    specializationOptions('Software Engineering').some(
      (option) => option.value === 'Python',
    ),
  );
  assert.ok(
    specializationOptions('Civil Engineering').some(
      (option) => option.value === 'Revit',
    ),
  );
});

test('learning progress counts only persisted completed tasks and stays topic-scoped', () => {
  const weeks = [
    {
      week_number: 1,
      theme: 'Foundations',
      starts: '2026-01-01T00:00:00Z',
      ends: '2026-01-08T00:00:00Z',
      tasks: [
        {
          task_id: '1:one',
          date: '2026-01-01',
          title: 'First task',
          expected_outcome: 'Understand the topic',
          estimated_minutes: 30,
          status: 'completed',
          topic_id: 'topic-a',
        },
        {
          task_id: '1:two',
          date: '2026-01-02',
          title: 'Second task',
          expected_outcome: 'Practice the topic',
          estimated_minutes: 30,
          status: 'deferred',
          topic_id: 'topic-a',
        },
        {
          task_id: '1:three',
          date: '2026-01-03',
          title: 'Other topic',
          expected_outcome: 'Apply the concept',
          estimated_minutes: 30,
          status: 'completed',
          topic_id: 'topic-b',
        },
      ],
    },
  ];

  assert.deepEqual(taskProgress(weeks), { completed: 2, total: 3 });
  assert.deepEqual(topicTaskProgress(weeks, 'topic-a'), {
    completed: 1,
    total: 2,
  });
  assert.deepEqual(topicTaskProgress(weeks, 'topic-c'), {
    completed: 0,
    total: 0,
  });
});
