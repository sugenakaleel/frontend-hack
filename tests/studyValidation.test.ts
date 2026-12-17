import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { studyValidationMessage } from '../features/learning/studyValidation.ts';

function translate(locale: string) {
  const strings = JSON.parse(readFileSync(new URL(`../locales/${locale}/common.json`, import.meta.url), 'utf8'));
  return (key: string): string => key.split('.').reduce((v, k) => v[k], strings);
}

test('422 identifies missing and invalid study fields without rendering submitted values or unknown metadata', () => {
  const msg = studyValidationMessage(422, {
    code: 'validation_error', message: 'secret raw message', details: [
      { location: ['body', 'daily_hours'], type: 'missing', message: 'secret input' },
      { location: ['body', 'preferences', 0], type: 'secret type', message: 'secret input' },
      { location: ['header', 'language'], type: 'missing', message: 'secret header' },
      { location: ['body', 'secret field'], type: 'extra_forbidden', message: 'secret field' },
    ],
  }, translate('en'))!;
  assert.match(msg, /validation_error/);
  assert.match(msg, /This field is required\. \(body\.daily_hours: missing\)/);
  assert.match(msg, /This value wasn’t accepted\. \(body\.preferences\)/);
  assert.doesNotMatch(msg, /secret|header|connection|undefined/i);
});

test('localized timezone HTTPException uses safe text; unknown 422 and other HTTP errors stay distinct', () => {
  const t = translate('ar');
  const msg = studyValidationMessage(422, { code: 'validation_error', message:
    "تحتوي بيانات الطلب على حقول غير صالحة. (1 validation error for Preferences\ntimezone\n  Value error, Invalid IANA timezone [type=value_error, input_value='secret', input_type=str])" }, t)!;
  assert.match(msg, /المنطقة الزمنية للجهاز/);
  assert.match(msg, /body\.timezone: value_error/);
  assert.doesNotMatch(msg, /secret|input_value/);
  const fallback = studyValidationMessage(422, { code: 'secret', message: 'secret' }, t)!;
  assert.match(fallback, /HTTP 422/);
  assert.doesNotMatch(fallback, /secret|timezone/);
  assert.equal(studyValidationMessage(408, undefined, t), null);
});
