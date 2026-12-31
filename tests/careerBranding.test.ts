import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCvClient, parseTerms } from '../features/branding/cvClient.ts';
import { portfolioText } from '../features/branding/portfolio.ts';
import { profileCv, tailoredCv, combineCv, cvPdfRequest } from '../features/branding/profileCv.ts';

test('tailored PDF uses version evidence, excludes duplicate header data and follows the selected layout', () => {
  const cv = tailoredCv({ name: 'Student', contact: ['student@example.invalid'] }, 'Designer', [
    { category: 'other', text: 'Student' }, { category: 'projects', text: 'Accessible maps' },
    { category: 'projects', text: 'Accessible maps' }, { category: 'other', text: 'Student award' },
  ], true);
  assert.deepEqual(cv.sections.map(s => s.lines), [['Designer'], ['Accessible maps'], ['Student award']]);
  const combined = combineCv(cv, {...cv, sections:[{heading:'المشاريع', lines:[' Accessible maps ', 'Second project']}]});
  assert.deepEqual(combined.sections[1]!.lines, ['Accessible maps', 'Second project']);
  assert.deepEqual(cv.sections[1]!.lines, ['Accessible maps']);
  assert.equal(cv.sections[1]!.heading, 'المشاريع');
  assert.deepEqual(cvPdfRequest(cv, 'modern', 'ar', 'unused'), { ...cv, template: 'modern', language: 'ar' });
});

test('profile PDF uses only previewed content and never includes a photo in text-only templates', () => {
  const p = { full_name: ' Student ', email: 'a@example.invalid', skills: ['SQL', 'SQL'], employment_experience: [], internship_experience: [], projects: ['Project'], academic_achievements: [], certifications: [], languages_spoken: [], cv_document_ids: ['private-id'], additional_information: 'private note' } as unknown as MasariStudentProfile;
  const cv = profileCv(p, key => key.split('.').pop()!);
  assert.deepEqual(cv, { name: 'Student', contact: ['a@example.invalid'], sections: [{ heading: 'secSkills', lines: ['SQL'] }, { heading: 'secProjects', lines: ['Project'] }] });
  for (const layout of ['classic', 'modern'] as const) assert.ok(!('photo' in cvPdfRequest(cv, layout, 'en', 'jpeg')));
  assert.equal(cvPdfRequest(cv, 'portrait', 'ar', 'jpeg').photo, 'jpeg');
});
import type { ApiRequestOptions } from '../types/api.ts';
import type { MasariStudentProfile } from '../types/onboarding.ts';

test('tailoring sends only the selected role and normalized terms; exports refer to the revised version, never the original', async () => {
  const calls: [string, ApiRequestOptions | undefined][] = [];
  const cv = createCvClient({ async request<T>(path: string, options?: ApiRequestOptions) {
    calls.push([path, options]);
    return (path.endsWith('/versions') ? { version_id: 'v 2' } : { export_id: 'export/2' }) as T;
  } });
  const terms = parseTerms(' SQL، Python\nSQL,  ');
  const result = await cv.tailor('cv/1', ' Analyst ', terms);
  for (const format of ['pdf', 'docx'] as const) {
    assert.equal(await cv.export('cv/1', result.version_id, format), '/api/v1/cvs/cv%2F1/exports/export%2F2');
  }
  assert.deepEqual(calls, [
    ['/api/v1/cvs/cv%2F1/versions', { method: 'POST', body: { target_role: 'Analyst', required_terms: ['SQL', 'Python'] } }],
    ['/api/v1/cvs/cv%2F1/versions/v%202/export/pdf', { method: 'POST' }],
    ['/api/v1/cvs/cv%2F1/versions/v%202/export/docx', { method: 'POST' }],
  ]);
});

test('reading or proposing evidence does not approve it; a decision targets one proposal', async () => {
  const calls: [string, ApiRequestOptions | undefined][] = [];
  const cv = createCvClient({ async request<T>(path: string, options?: ApiRequestOptions) { calls.push([path, options]); return {} as T; } });
  await cv.evidence('doc'); await cv.propose('doc'); await cv.decide('p/1', 'rejected');
  assert.deepEqual(calls, [
    ['/api/v1/cvs/doc/evidence', undefined], ['/api/v1/cvs/doc/evidence/review', { method: 'POST' }],
    ['/api/v1/cvs/evidence/p%2F1', { method: 'PATCH', body: { approval_status: 'rejected' } }],
  ]);
});

test('private portfolio includes previewed sections but omits identifiers, contacts, and document links', () => {
  const profile = { full_name: 'Student', additional_information: 'Research interests', institution: 'University', field_of_study: 'IT', skills: ['SQL'], projects: ['Catalogue'],
    employment_experience: [{ role_title: 'Intern', organization: 'Clinic' }], email: 'private@example.org', phone_number: 'secret', cv_document_ids: ['sensitive-id'], profile_photo_url: 'sensitive-url' } as unknown as MasariStudentProfile;
  const text = portfolioText(profile, { education: '', skills: 'Skills', experience: 'Experience', projects: 'Projects' });
  assert.equal(text, 'Student\n\nUniversity · IT\n\nResearch interests\n\nSkills\n• SQL\n\nExperience\n• Intern · Clinic\n\nProjects\n• Catalogue');
});
