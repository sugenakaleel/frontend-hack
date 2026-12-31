import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  defaultEmptyAgentActivityBoundary,
  sanitizeAgentDisplayText,
} from '../features/home/agentActivityTypes.ts';

test('Activity Panel data boundary defaults to honest empty state without fake records', async () => {
  const res = await defaultEmptyAgentActivityBoundary.loadActivities();
  assert.deepEqual(res, { activities: [], blockedActions: [] });
});

test('sanitizeAgentDisplayText redacts student emails, phone numbers, and raw JSON payloads', () => {
  assert.equal(
    sanitizeAgentDisplayText('Contact mariam@example.ae or +971501234567'),
    'Contact [redacted-email] or [redacted-phone]',
  );
  assert.equal(
    sanitizeAgentDisplayText('{"rawPrompt":"secret"}'),
    '[Structured payload hidden]',
  );
  assert.equal(
    sanitizeAgentDisplayText('Evaluated career match criteria'),
    'Evaluated career match criteria',
  );
});
