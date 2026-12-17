import type { ApiErrorBody } from '../../types/api';

const fields = new Set([
  'career_goal', 'proficiency', 'preferences', 'focus_areas', 'daily_hours',
  'instructions', 'timezone', 'language', 'request_key', 'status',
]);
const types = new Set([
  'missing', 'value_error', 'literal_error', 'string_type', 'string_too_short',
  'string_too_long', 'list_type', 'too_long', 'too_short', 'float_type',
  'float_parsing', 'finite_number', 'greater_than_equal', 'less_than_equal',
  'uuid_parsing', 'uuid_type', 'extra_forbidden', 'json_invalid',
]);

export function studyValidationMessage(
  status: number,
  payload: ApiErrorBody | undefined,
  t: (key: string) => string,
): string | null {
  if (status !== 422) return null;
  const lines = new Set<string>();
  const add = (field: string, type: unknown) => {
    const reason = type === 'missing' ? 'required' : 'invalid';
    const tag = typeof type === 'string' && types.has(type) ? `: ${type}` : '';
    lines.add(`${t(`study.validation.fields.${field}`)} — ${t(`study.validation.${reason}`)} (body.${field}${tag})`);
  };
  if (Array.isArray(payload?.details)) {
    for (const detail of payload.details) {
      const loc = detail?.location;
      if (Array.isArray(loc) && loc[0] === 'body' && fields.has(loc[1])) {
        add(loc[1], detail.type);
      }
    }
  }
  // Repository validation on preference edits can arrive as an HTTPException
  // with a Pydantic message containing input_value. Never render that message.
  const msg = typeof payload?.message === 'string' ? payload.message : '';
  const knownMessage = msg.startsWith('تحتوي بيانات الطلب على حقول غير صالحة. (') && msg.endsWith(')')
    ? msg.slice(msg.indexOf('(') + 1, -1)
    : msg;
  const invalidZone = knownMessage === 'Invalid IANA timezone' ||
    knownMessage === 'Value error, Invalid IANA timezone' ||
    /^\d+ validation errors? for Preferences\r?\ntimezone\r?\n +Value error, Invalid IANA timezone \[type=value_error,/.test(knownMessage);
  if (!lines.size && invalidZone) {
    add('timezone', 'value_error');
  }
  const code = payload?.code === 'validation_error' ? 'validation_error' : 'HTTP 422';
  return [`${t('study.validation.summary')} (${code})`, ...lines].join('\n');
}
