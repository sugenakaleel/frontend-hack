import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import type { useStudentWorkspaceStore as WorkspaceStore } from '../store/useStudentWorkspaceStore.ts';
import type { homepageApi as HomepageApi } from '../services/homepageApi.ts';
import type { onboardingApi as OnboardingApi } from '../services/onboardingApi.ts';
import type { MasariStudentProfile } from '../types/onboarding.ts';
import { changedProfileFields, createSerialMutationQueue, linkUploadedResume, resumeConsentAge, profileRecommendationKey, validGraduationYear, validateResumeFile } from '../services/profileEditing.ts';

describe('profile editing persistence', () => {
  it('explicitly clears removed values without resending unchanged fields', () => {
    assert.deepEqual(changedProfileFields({ full_name: 'Student', skills: ['SQL'], institution: 'University', graduation_year: 2028 },
      { full_name: 'Student', skills: [], institution: '', graduation_year: null }),
    { skills: [], institution: '', graduation_year: null, clear_fields: ['skills', 'institution', 'graduation_year'] });
    assert.deepEqual(changedProfileFields({ skills: ['SQL'] }, { skills: ['SQL'] }), {});
  });
  it('clears the legacy portfolio alias rather than resurrecting a deleted link', () => {
    assert.deepEqual(changedProfileFields({ portfolio_url: 'https://example.org', github_url: '' }, { portfolio_url: '', github_url: '' }),
      { portfolio_url: '', portfolio_or_github_url: '', clear_fields: ['portfolio_url', 'portfolio_or_github_url'] });
  });
  it('serializes saves and allows retry after failure', async () => {
    const queue = createSerialMutationQueue();
    const calls: number[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const first = queue(async () => { calls.push(1); await gate; throw new Error('offline'); });
    const failure = assert.rejects(first, /offline/);
    const second = queue(async () => { calls.push(2); return 'saved'; });
    await Promise.resolve();
    assert.deepEqual(calls, [1]);
    release();
    await failure;
    assert.equal(await second, 'saved');
    assert.deepEqual(calls, [1, 2]);
  });
  it('rejects partial or malformed graduation years instead of clearing saved data', () => {
    for (const value of ['20', '2026abc', '1989', '2041']) assert.equal(validGraduationYear(value), false);
    for (const value of ['', '2026', ' 2030 ']) assert.equal(validGraduationYear(value), true);
  });
  it('refreshes recommendations for career edits and resumes but not contact or photo saves', () => {
    const profile = { skills: ['SQL'], career_interests: ['Data'], phone_number: '123', profile_photo_url: 'old' };
    assert.equal(profileRecommendationKey(profile), profileRecommendationKey({ ...profile, phone_number: '456', profile_photo_url: 'new' }));
    for (const change of [{ skills: ['Python'] }, { graduation_year: 2028 }, { projects: ['Portfolio'] }, { cv_document_ids: ['resume-1'] }]) {
      assert.notEqual(profileRecommendationKey(profile), profileRecommendationKey({ ...profile, ...change }));
    }
  });
  it('accepts Arabic and Latin ages but requires student and minor guardian consent', () => {
    assert.equal(resumeConsentAge('١٧', true, false), null);
    assert.equal(resumeConsentAge('١٧', true, true), 17);
    assert.equal(resumeConsentAge('۱۸', true, false), 18);
    assert.equal(resumeConsentAge('18', false, true), null);
    assert.equal(resumeConsentAge('', true, true), null);
    assert.equal(resumeConsentAge('12', true, true), null);
    assert.equal(resumeConsentAge('13', true, true), 13);
    assert.equal(resumeConsentAge('١٠٠', true, false), 100);
    assert.equal(resumeConsentAge('101', true, true), null);
  });
  it('preserves existing profile links without attaching unrelated library documents on upload or retry', () => {
    const selected = { document_id: 'resume', original_filename: 'resume.pdf', size_bytes: 100, created_at: '', media_type: 'application/pdf' };
    const other = { ...selected, document_id: 'unlinked' };
    const first = linkUploadedResume(['already-linked'], [other], selected);
    assert.deepEqual(first, { cv_document_ids: ['already-linked', 'resume'], documents: [other, selected] });
    assert.deepEqual(linkUploadedResume(first.cv_document_ids, first.documents, selected), first);
  });
  it('validates resume extensions, content types and size before uploading', () => {
    assert.equal(validateResumeFile({ name: 'resume.PDF', size: 128, mimeType: 'application/pdf' }), true);
    assert.equal(validateResumeFile({ name: 'resume.docx', size: 128 }), true);
    assert.equal(validateResumeFile({ name: 'resume.docx', mimeType: 'application/zip' }), true);
    assert.equal(validateResumeFile({ name: 'resume.pdf', mimeType: 'application/zip' }), false);
    assert.equal(validateResumeFile({ name: 'archive.zip', mimeType: 'application/zip' }), false);
    assert.equal(validateResumeFile({ name: 'ملفي.PDF', size: null, mimeType: 'application/octet-stream' }), true);
    assert.equal(validateResumeFile({ name: 'pdf', size: 128 }), false);
    assert.equal(validateResumeFile({ name: '.docx', size: 128 }), false);
    for (const file of [{ name: 'resume.exe' }, { name: 'resume.pdf', size: 0 }, { name: 'resume.pdf', size: 5 * 1024 * 1024 + 1 }, { name: 'resume.pdf', mimeType: 'image/png' }]) {
      assert.equal(validateResumeFile(file), false);
    }
  });
});

// Execute the production modules with only native/network boundaries replaced.
function loadModule<T>(relativePath: string, dependencies: Record<string, unknown>): T {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const require = createRequire(import.meta.url);
  new Function('require', 'module', 'exports', compiled)(
    (name: string) => dependencies[name] ?? require(name), module, module.exports,
  );
  return module.exports as T;
}

it('only marks opportunity snapshots verified when the API supplies evidence', () => {
  const { normalizeOpportunitySnapshot } = loadModule<typeof import('../services/homepageApi.ts')>(
    '../services/homepageApi.ts', { '@/services/apiClient': {} },
  );
  const item = { id: 'listing', title: 'Listing', official_url: 'https://example.org/listing' };
  assert.equal(normalizeOpportunitySnapshot(item).verified, false);
  assert.equal(normalizeOpportunitySnapshot({ ...item, source_verified: true }).verified, true);
  assert.equal(normalizeOpportunitySnapshot({ ...item, verification_status: 'verified' }).verified, true);
  assert.equal(normalizeOpportunitySnapshot({ ...item, verification_status: 'pending', verified: true }).verified, false);
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
const student = (skills: string[]): MasariStudentProfile => ({
  user_id: 'student', skills, full_name: 'Student', email: 'student@example.com', email_read_only: true,
  phone_number: '', country_of_residence: '', preferred_language: 'en', education_level: 'undergraduate',
  career_interests: [], institution: '', major_or_course: '', graduation_year: null, academic_achievements: [],
  internship_experience: [], has_no_internship_experience: true, employment_experience: [], has_no_employment_experience: true,
  projects: [], certifications: [], languages_spoken: [], linkedin_url: '', portfolio_or_github_url: '', career_goals: [],
  preferred_job_location: '', preferred_job_type: 'internship', cv_document_ids: [], additional_information: '',
  additional_information_updated_at: null, onboarding_status: 'completed', onboarding_completed: true,
  missing_mandatory_fields: [], missing_field_details: [], profile_photo_status: 'skipped', photo_step_completed: true,
  has_approved_profile_photo: false, completion_percentage: 100, last_onboarding_topic: '',
  created_at: '', updated_at: '', completed_at: '',
});
const feed = (id: string) => ({ results: [{ id, title: id }], saved_ids: [], total: 1, personalized: true });

function workspaceHarness() {
  const requests: { path: string; options?: unknown }[] = [];
  const feeds: ReturnType<typeof deferred<ReturnType<typeof feed>>>[] = [];
  const searches: ReturnType<typeof deferred<Awaited<ReturnType<typeof HomepageApi.researchOpportunities>>>>[] = [];
  const learning: ReturnType<typeof deferred<{ paths: { id: string }[]; recommended_courses: []; total_courses: number }>>[] = [];
  const profileRead = deferred<{ profile: MasariStudentProfile; cv_documents: [] }>();
  const { homepageApi } = loadModule<{ homepageApi: typeof HomepageApi }>('../services/homepageApi.ts', {
    '@/services/apiClient': { apiClient: { request: (path: string, options?: unknown) => {
      requests.push({ path, options });
      if (path === '/api/v1/explore/research') {
        const next = deferred<Awaited<ReturnType<typeof HomepageApi.researchOpportunities>>>();
        searches.push(next); return next.promise;
      }
      if (path === '/api/v1/explore/feed') { const next = deferred<ReturnType<typeof feed>>(); feeds.push(next); return next.promise; }
      if (path === '/api/v1/learning/recommendations') {
        const next = deferred<{ paths: { id: string }[]; recommended_courses: []; total_courses: number }>();
        learning.push(next); return next.promise;
      }
      return Promise.resolve([]);
    } } },
  });
  const { useStudentWorkspaceStore: store } = loadModule<{ useStudentWorkspaceStore: typeof WorkspaceStore }>('../store/useStudentWorkspaceStore.ts', {
    '@/services/homepageApi': { homepageApi, normalizeOpportunitySnapshot: (item: unknown) => item },
    '@/services/onboardingApi': { onboardingApi: { getProfile: () => profileRead.promise } },
    '@/services/profileEditing': { profileRecommendationKey },
  });
  store.getState().bindUser('student');
  return { store, requests, feeds, learning, profileRead, searches };
}

describe('specialist discovery', () => {
  const row = { id: 'match', title: 'Programme', verification_status: 'verified', match_reason_ar: 'يتوافق مع تخصصك' };
  it('posts only on request, ignores duplicate taps and never replaces the feed', async () => {
    const h = workspaceHarness();
    h.store.getState().syncProfile(student(['SQL']));
    h.feeds[0]!.resolve(feed('regular'));
    await flush();
    h.store.getState().setActiveTab('explore');
    assert.equal(h.searches.length, 0);
    for (const status of ['partial', 'ready', 'unavailable', 'no_matches'] as const) {
      const pending = h.store.getState().runResearch('student');
      await h.store.getState().runResearch('student');
      const next = h.searches.shift()!;
      assert.equal(h.searches.length, 0);
      next.resolve({ status, agents_used: ['specialist'], items: [row, { ...row, id: 'unverified', verification_status: 'unverified' }] });
      await pending;
      assert.deepEqual(h.store.getState().research.items, ['partial', 'ready'].includes(status) ? [row] : []);
      assert.equal(h.store.getState().recommendedOpportunities[0]?.id, 'regular');
    }
    assert.deepEqual(h.requests.find((r) => r.path.endsWith('/research'))?.options, { method: 'POST', timeoutMs: 90_000 });
    const empty = h.store.getState().runResearch('student');
    h.searches.shift()!.resolve({ status: 'ready', agents_used: [], items: [] });
    await empty;
    assert.equal(h.store.getState().research.status, 'no_matches');
    const failure = h.store.getState().runResearch('student');
    h.searches.shift()!.reject(new Error('offline'));
    await failure;
    assert.deepEqual(h.store.getState().research, { status: 'unavailable', items: [] });
    assert.equal(h.store.getState().recommendedOpportunities[0]?.id, 'regular');
  });
  it('discards superseded results across account changes and profile saves', async () => {
    const h = workspaceHarness();
    const original = h.store.getState().runResearch('student');
    h.store.getState().bindUser('other');
    await h.store.getState().runResearch('student');
    h.store.getState().bindUser('student');
    const current = h.store.getState().runResearch('student');
    h.searches[0]!.resolve({ status: 'ready', agents_used: [], items: [row] });
    await original;
    assert.equal(h.store.getState().research.status, 'loading');
    h.store.getState().syncProfile(student(['Design']));
    h.searches[1]!.resolve({ status: 'partial', agents_used: [], items: [row] });
    await current;
    assert.deepEqual(h.store.getState().research, { status: 'idle', items: [] });
  });
});

describe('personalized workspace integration', () => {
  it('loads only profile-matched opportunities and retains them across navigation', async () => {
    const h = workspaceHarness();
    const loading = h.store.getState().loadInitialDashboard('student', 'offline');
    h.profileRead.resolve({ profile: student(['SQL']), cv_documents: [] });
    h.feeds[0]!.resolve(feed('matched'));
    h.learning[0]!.resolve({ paths: [], recommended_courses: [], total_courses: 0 });
    await loading;
    assert.deepEqual(h.store.getState().opportunities.map((item) => item.id), ['matched']);
    assert.deepEqual(h.store.getState().recommendedOpportunities.map((item) => item.id), ['matched']);
    h.store.getState().setActiveTab('profile');
    h.store.getState().setActiveTab('explore');
    await h.store.getState().loadInitialDashboard('student', 'offline');
    assert.equal(h.feeds.length, 1);
    assert.equal(h.requests.some(({ path }) => path === '/api/v1/opportunities'), false);
    assert.deepEqual(h.requests.find(({ path }) => path === '/api/v1/explore/feed')?.options, { method: 'GET', query: { limit: 100 } });

    const refreshing = h.store.getState().refreshDashboard('student', 'offline');
    h.feeds[1]!.resolve(feed('updated-match'));
    h.learning[1]!.resolve({ paths: [], recommended_courses: [], total_courses: 0 });
    await refreshing;
    assert.equal(h.store.getState().recommendedOpportunities[0]?.id, 'updated-match');
    assert.equal(h.store.getState().opportunities[0]?.id, 'updated-match');
  });

  it('does not substitute general catalogue results for an empty or failed personalized feed', async () => {
    const h = workspaceHarness();
    h.store.getState().syncProfile(student(['SQL']));
    h.feeds[0]!.resolve({ ...feed('generic'), personalized: false });
    await flush();
    assert.deepEqual(h.store.getState().recommendedOpportunities, []);
    assert.deepEqual(h.store.getState().opportunities, []);
    h.store.getState().syncProfile(student(['Python']));
    h.feeds[1]!.reject(new Error('feed offline'));
    await flush();
    assert.deepEqual(h.store.getState().recommendedOpportunities, []);
    assert.deepEqual(h.store.getState().opportunities, []);
    assert.equal(h.store.getState().oppError, 'feed offline');
    assert.equal(h.store.getState().recError, 'feed offline');
    assert.equal(h.requests.some(({ path }) => path === '/api/v1/opportunities'), false);
  });

  it('keeps newer profile saves and recommendation loading when initial dashboard responses arrive late', async () => {
    const h = workspaceHarness();
    const loading = h.store.getState().loadInitialDashboard('student', 'offline');
    h.store.getState().syncProfile(student(['Python']));
    h.profileRead.resolve({ profile: student(['SQL']), cv_documents: [] });
    h.feeds[0]!.resolve(feed('outdated'));
    h.learning[0]!.resolve({ paths: [{ id: 'outdated' }], recommended_courses: [], total_courses: 0 });
    await loading;
    assert.deepEqual(h.store.getState().profile?.skills, ['Python']);
    assert.equal(h.store.getState().loadingRecommendations, true);
    assert.equal(h.store.getState().loadingLearning, true);
    assert.deepEqual(h.store.getState().opportunities, []);
    assert.deepEqual(h.store.getState().learningPaths, []);
    h.feeds[1]!.resolve(feed('current'));
    h.learning[1]!.resolve({ paths: [{ id: 'current' }], recommended_courses: [], total_courses: 0 });
    await flush();
    assert.equal(h.store.getState().recommendedOpportunities[0]?.id, 'current');
    assert.equal(h.store.getState().opportunities[0]?.id, 'current');
    assert.equal(h.store.getState().learningPaths[0]?.id, 'current');
    assert.equal(h.store.getState().loadingRecommendations, false);
    assert.equal(h.store.getState().loadingLearning, false);
  });

  it('ignores reversed recommendation responses and responses for a previous account', async () => {
    const h = workspaceHarness();
    h.store.getState().syncProfile(student(['SQL']));
    h.store.getState().syncProfile(student(['Python']));
    h.feeds[1]!.resolve(feed('new'));
    h.learning[1]!.resolve({ paths: [{ id: 'new' }], recommended_courses: [], total_courses: 0 });
    await flush();
    h.feeds[0]!.resolve(feed('old'));
    h.learning[0]!.resolve({ paths: [{ id: 'old' }], recommended_courses: [], total_courses: 0 });
    await flush();
    assert.equal(h.store.getState().recommendedOpportunities[0]?.id, 'new');
    assert.equal(h.store.getState().learningPaths[0]?.id, 'new');
    h.store.getState().syncProfile(student(['Rust']));
    h.store.getState().bindUser('another');
    h.feeds[2]!.resolve(feed('other-account'));
    await flush();
    assert.deepEqual(h.store.getState().opportunities, []);
  });
});

describe('resume upload service integration', () => {
  it('reports missing configuration without exposing request or file details', async () => {
    const warnings: string[] = [];
    const { apiClient } = loadModule<{ apiClient: typeof import('../services/apiClient.ts').apiClient }>('../services/apiClient.ts', {
      'react-native': {}, 'expo-file-system/legacy': {}, '@/services/secureTokenStorage': {},
      '@/config/env': { publicConfig: { apiBaseUrl: '', apiTimeoutMs: 1000 }, isApiBaseUrlConfigured: () => false },
      '@/utils/logger': { appLogger: { warn: (message: string) => warnings.push(message) } },
    });
    apiClient.setLanguageProvider(() => 'ar');
    await assert.rejects(apiClient.request('/private/student'), { code: 'api_not_configured', message: 'تعذّر إكمال الطلب الآن. يُرجى المحاولة بعد قليل.' });
    await assert.rejects(apiClient.uploadMultipart('/private/student', {
      appLanguage: 'en', fileUri: 'file:///private/student.pdf', fieldName: 'file', mimeType: 'application/pdf',
    }), { code: 'api_not_configured', message: 'Something went wrong. Please try again in a moment.' });
    assert.equal(warnings.length, 2);
    for (const message of warnings) {
      assert.match(message, /api_not_configured/);
      assert.doesNotMatch(message, /private|student|\.pdf/);
    }
  });
  it('constructs browser multipart bodies and rejects empty or oversized blobs before uploading', async () => {
    const { apiClient } = loadModule<{ apiClient: typeof import('../services/apiClient.ts').apiClient }>('../services/apiClient.ts', {
      'react-native': { Platform: { OS: 'web' } }, 'expo-file-system/legacy': {},
      '@/config/env': { publicConfig: { apiBaseUrl: 'https://masari.example' }, isApiBaseUrlConfigured: () => true },
      '@/services/secureTokenStorage': {}, '@/utils/logger': {},
    });
    let uploads = 0;
    apiClient.request = async (_path, options) => {
      uploads++;
      const form = options?.body;
      assert.ok(form instanceof FormData);
      const file = form.get('file');
      assert.ok(file instanceof Blob);
      assert.equal((file as File).name, 'CV.pdf');
      assert.equal(file.type, 'application/pdf');
      assert.equal(await file.text(), 'test');
      assert.equal(form.get('student_consent'), 'true');
      throw new Error('verified request');
    };
    const options = { fileUri: 'data:text/plain,test', fieldName: 'file', filename: 'CV.pdf', mimeType: 'application/pdf', parameters: { student_consent: 'true' } };
    await assert.rejects(apiClient.uploadMultipart('/upload', options), /verified request/);
    await assert.rejects(apiClient.uploadMultipart('/upload', { ...options, maxBytes: 2 }), { code: 'file_too_large' });
    await assert.rejects(apiClient.uploadMultipart('/upload', { ...options, fileUri: 'data:text/plain,' }), { code: 'file_missing' });
    assert.equal(uploads, 1);
  });
  it('uses the browser-selected file and filename without copying to device storage', async () => {
    const uri = 'blob:https://masari.example/selected';
    const { onboardingApi } = loadModule<{ onboardingApi: typeof OnboardingApi }>('../services/onboardingApi.ts', {
      'react-native': { Platform: { OS: 'web' } }, 'expo-crypto': {}, 'expo-file-system/legacy': {},
      '@/services/profileEditing': { createSerialMutationQueue },
      '@/services/apiClient': { apiClient: { uploadMultipart: async (_path: string, options: { fileUri: string; filename: string }) => {
        assert.equal(options.fileUri, uri);
        assert.equal(options.filename, 'My resume.pdf');
        return { document: { document_id: 'uploaded' } };
      } } },
    });
    const result = await onboardingApi.uploadSupportingCv({ uri, name: 'My resume.pdf', mimeType: 'application/pdf', age: 18, studentConsent: true, guardianConsent: false });
    assert.equal(result.document_id, 'uploaded');
  });
  it('orders field, biography and photo mutations and continues after a failed write', async () => {
    const pending = deferred<unknown>();
    const calls: string[] = [];
    const { onboardingApi } = loadModule<{ onboardingApi: typeof OnboardingApi }>('../services/onboardingApi.ts', {
      'react-native': { Platform: { OS: 'android' } }, 'expo-crypto': {}, 'expo-file-system/legacy': {},
      '@/services/profileEditing': { createSerialMutationQueue },
      '@/services/apiClient': { apiClient: { request: (path: string) => {
        calls.push(path);
        return calls.length === 1 ? pending.promise : Promise.resolve({ profile: student(['SQL']) });
      } } },
    });
    const fieldSave = onboardingApi.updateProfile({ skills: ['SQL'] });
    const failed = assert.rejects(fieldSave, /offline/);
    const biography = onboardingApi.autosaveAboutMe('Hello');
    const photo = onboardingApi.removeProfilePhoto();
    await flush();
    assert.deepEqual(calls, ['/api/v1/onboarding/profile']);
    pending.reject(new Error('offline'));
    await Promise.all([failed, biography, photo]);
    assert.deepEqual(calls, ['/api/v1/onboarding/profile', '/api/v1/onboarding/profile/about-me', '/api/v1/onboarding/profile/photo']);
  });
  it('preserves PDF/DOCX basenames, sends explicit consent and cleans only its upload copy after success or failure', async () => {
    for (const name of ['My resume.PDF', '??????.docx']) {
      for (const fail of [false, true]) {
        const copies: { from: string; to: string }[] = [];
        const removed: string[] = [];
        const requests: { path: string; options: Record<string, unknown> }[] = [];
        const { onboardingApi } = loadModule<{ onboardingApi: typeof OnboardingApi }>('../services/onboardingApi.ts', {
          'react-native': { Platform: { OS: 'android' } },
          'expo-crypto': { randomUUID: () => 'upload-id' },
          'expo-file-system/legacy': {
            cacheDirectory: 'file:///cache/', makeDirectoryAsync: async () => undefined,
            copyAsync: async (copy: { from: string; to: string }) => { copies.push(copy); },
            deleteAsync: async (uri: string) => { removed.push(uri); },
          },
          '@/services/profileEditing': { createSerialMutationQueue },
          '@/services/apiClient': { apiClient: { uploadMultipart: async (path: string, options: Record<string, unknown>) => {
            requests.push({ path, options });
            if (fail) throw new Error('offline');
            return { document: { document_id: 'uploaded' } };
          } } },
        });
        const upload = onboardingApi.uploadSupportingCv({ uri: 'file:///picker/random-name', name, mimeType: name.endsWith('docx') ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/pdf', age: 17, studentConsent: true, guardianConsent: true });
        if (fail) await assert.rejects(upload, /offline/);
        else assert.equal((await upload).document_id, 'uploaded');
        assert.equal(decodeURIComponent(copies[0]!.to.split('/').pop()!), name);
        assert.equal(requests[0]!.path, '/api/v1/cvs');
        assert.deepEqual(requests[0]!.options.parameters, { age: '17', student_consent: 'true', guardian_consent: 'true' });
        assert.equal(requests[0]!.options.fileUri, copies[0]!.to);
        assert.deepEqual(removed, ['file:///cache/resume-upload-id/']);
      }
    }
  });
});
