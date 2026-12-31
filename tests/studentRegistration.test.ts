import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkDemoParentConsentStatus,
  doesGoogleEmailMatchRegistration,
  evaluateLoginGate,
  parseNumericAge,
  studentRegistrationRepository,
  validateStudentRegistration,
  type StudentPreRegistration,
} from '../features/auth/studentRegistration.ts';
import {
  initialParentPortalState,
  updateParentPortalState,
} from '../features/parent/parentPortalRepository.ts';

function makeBaseInput(overrides: Partial<Parameters<typeof validateStudentRegistration>[0]> = {}) {
  return {
    fullName: 'Layla Al Mansoori',
    studentEmail: 'layla.student@example.ae',
    mobileWithCountryCode: '+971501234567',
    ageText: '16',
    countryOfResidence: 'United Arab Emirates',
    educationLevel: 'higher_secondary' as const,
    adultMonitoringEnabled: false,
    parentName: 'Mariam Al Mansoori',
    parentRelationship: 'mother' as const,
    parentEmail: 'mariam.parent@example.ae',
    parentMobile: '+971509876543',
    ...overrides,
  };
}

test('parseNumericAge enforces 15-120 range with no upper restriction below 120', () => {
  assert.equal(parseNumericAge('13'), null);
  assert.equal(parseNumericAge('14'), null);
  assert.equal(parseNumericAge('15'), 15);
  assert.equal(parseNumericAge('23'), 23);
  assert.equal(parseNumericAge('120'), 120);
  assert.equal(parseNumericAge('121'), null);

  const age14 = validateStudentRegistration(makeBaseInput({ ageText: '14' }));
  assert.equal(age14.valid, false);
  assert.equal(age14.errorCode, 'invalid_age');
});

test('Age 15 and Age 17 require mandatory parent consent; pending/declined blocks access, approved allows access', () => {
  for (const ageText of ['15', '17']) {
    const res = validateStudentRegistration(makeBaseInput({ ageText }));
    assert.equal(res.valid, true);
    assert.equal(res.normalizedAge, Number(ageText));
    assert.equal(res.requiresParentConsent, true);

    const reg: StudentPreRegistration = {
      registrationId: `reg-${ageText}`,
      fullName: 'Layla Al Mansoori',
      studentEmail: 'layla.student@example.ae',
      mobileWithCountryCode: '+971501234567',
      age: Number(ageText),
      ageGroup: '15_17',
      countryOfResidence: 'United Arab Emirates',
      educationLevel: 'higher_secondary',
      requiresParentConsent: true,
      adultMonitoringEnabled: true,
      parentName: 'Mariam Al Mansoori',
      parentRelationship: 'mother',
      parentEmail: 'mariam.parent@example.ae',
      parentMobile: '+971509876543',
      linkedInviteCode: `MSR-AGE${ageText}`,
      createdAt: '2026-12-31T00:00:00Z',
      updatedAt: '2026-12-31T00:00:00Z',
    };

    let portal = initialParentPortalState();
    portal = updateParentPortalState(portal, {
      type: 'upsertStudentInvitation',
      studentUid: reg.registrationId,
      studentName: reg.fullName,
      ageGroup: '15_17',
      adultMonitoringEnabled: true,
      parentName: reg.parentName!,
      relationship: 'mother',
      parentEmail: reg.parentEmail!,
      parentMobile: reg.parentMobile!,
      inviteCode: reg.linkedInviteCode,
    });

    // Pending approval: student CANNOT proceed to Google Sign-In
    assert.deepEqual(checkDemoParentConsentStatus(reg, portal), {
      allowed: false,
      verificationSource: 'demo_local_state',
      reason: 'pending_parent_consent',
      consentStatus: 'pending',
    });

    // Parent registers, verifies Demo OTP, declines -> student CANNOT proceed
    portal = updateParentPortalState(portal, {
      type: 'registerParent',
      inviteCode: reg.linkedInviteCode!,
      fullName: reg.parentName!,
      email: reg.parentEmail!,
      mobile: reg.parentMobile!,
      otpChannel: 'email',
    });
    portal = updateParentPortalState(portal, {
      type: 'verifyDemoOtp',
      otpCode: portal.activeParent!.demoOtpCode,
    });
    portal = updateParentPortalState(portal, {
      type: 'submitConsent',
      decision: 'declined',
    });
    assert.deepEqual(checkDemoParentConsentStatus(reg, portal), {
      allowed: false,
      verificationSource: 'demo_local_state',
      reason: 'parent_declined',
      consentStatus: 'declined',
    });

    // Parent approves consent -> student CAN proceed
    portal = updateParentPortalState(portal, {
      type: 'submitConsent',
      decision: 'approved',
    });

    assert.deepEqual(checkDemoParentConsentStatus(reg, portal), {
      allowed: true,
      verificationSource: 'demo_local_state',
      consentStatus: 'approved',
    });
  }
});

test('Age 18 and Age 23 allow independent registration with optional adult monitoring', () => {
  for (const ageText of ['18', '23']) {
    const adultNoMonitor = validateStudentRegistration(
      makeBaseInput({
        ageText,
        adultMonitoringEnabled: false,
        parentName: '',
        parentEmail: '',
        parentMobile: '',
      }),
    );
    assert.equal(adultNoMonitor.valid, true);
    assert.equal(adultNoMonitor.normalizedAge, Number(ageText));
    assert.equal(adultNoMonitor.requiresParentConsent, false);

    const adultWithMonitor = validateStudentRegistration(
      makeBaseInput({
        ageText,
        adultMonitoringEnabled: true,
      }),
    );
    assert.equal(adultWithMonitor.valid, true);
    assert.equal(adultWithMonitor.requiresParentConsent, false);

    const adultReg: StudentPreRegistration = {
      registrationId: `reg-${ageText}`,
      fullName: 'Omar Al Hashimi',
      studentEmail: 'omar.student@example.ae',
      mobileWithCountryCode: '+971501234567',
      age: Number(ageText),
      ageGroup: '18_plus',
      countryOfResidence: 'United Arab Emirates',
      educationLevel: 'undergraduate',
      requiresParentConsent: false,
      adultMonitoringEnabled: false,
      createdAt: '2026-12-31T00:00:00Z',
      updatedAt: '2026-12-31T00:00:00Z',
    };

    assert.deepEqual(
      checkDemoParentConsentStatus(adultReg, initialParentPortalState()),
      { allowed: true, verificationSource: 'demo_local_state' },
    );
  }
});

test('doesGoogleEmailMatchRegistration requires non-empty registration & Google email; evaluateLoginGate preserves returning users', () => {
  const sameEmailResult = validateStudentRegistration(
    makeBaseInput({
      ageText: '16',
      studentEmail: 'shared@example.ae',
      parentEmail: 'SHARED@example.ae',
    }),
  );
  assert.equal(sameEmailResult.valid, false);
  assert.equal(sameEmailResult.errorCode, 'same_student_parent_email');

  const reg: StudentPreRegistration = {
    registrationId: 'reg-match',
    fullName: 'Noura',
    studentEmail: 'noura@example.ae',
    mobileWithCountryCode: '+971501234567',
    age: 19,
    ageGroup: '18_plus',
    countryOfResidence: 'United Arab Emirates',
    educationLevel: 'undergraduate',
    requiresParentConsent: false,
    adultMonitoringEnabled: false,
    createdAt: '2026-12-31T00:00:00Z',
    updatedAt: '2026-12-31T00:00:00Z',
  };

  assert.equal(doesGoogleEmailMatchRegistration(null, 'noura@example.ae'), false);
  assert.equal(doesGoogleEmailMatchRegistration(reg, ''), false);
  assert.equal(doesGoogleEmailMatchRegistration(reg, undefined), false);
  assert.equal(doesGoogleEmailMatchRegistration(reg, 'NOURA@example.ae'), true);
  assert.equal(doesGoogleEmailMatchRegistration(reg, 'parent@example.ae'), false);

  // Returning user (no local pre-registration): allowed to sign in normally
  assert.deepEqual(
    evaluateLoginGate({
      registration: null,
      portalState: null,
    }),
    { allowed: true, mode: 'returning_user' },
  );

  // Registered student with missing or mismatched Google email when verification required: blocked
  assert.deepEqual(
    evaluateLoginGate({
      registration: reg,
      portalState: null,
      googleEmail: '',
      requireRegisteredEmailMatch: true,
    }),
    {
      allowed: false,
      mode: 'registered_student',
      reason: 'missing_google_email',
      consentStatus: undefined,
    },
  );
  assert.deepEqual(
    evaluateLoginGate({
      registration: reg,
      portalState: null,
      googleEmail: 'other@example.ae',
      requireRegisteredEmailMatch: true,
    }),
    {
      allowed: false,
      mode: 'registered_student',
      reason: 'email_mismatch',
      consentStatus: undefined,
    },
  );
});

test('Student registration repository persists and reloads registration data', async () => {
  const store = new Map<string, string>();
  const repo = studentRegistrationRepository({
    getItem: async (k) => store.get(k) ?? null,
    setItem: async (k, v) => {
      store.set(k, v);
    },
  });

  const saved = await repo.save({
    registrationId: 'reg-persist',
    fullName: 'Zayed',
    studentEmail: 'zayed@example.ae',
    mobileWithCountryCode: '+971501234567',
    age: 23,
    ageGroup: '18_plus',
    countryOfResidence: 'United Arab Emirates',
    educationLevel: 'graduate',
    requiresParentConsent: false,
    adultMonitoringEnabled: true,
    parentName: 'Hessa',
    parentRelationship: 'mother',
    parentEmail: 'hessa@example.ae',
    parentMobile: '+971509876543',
    linkedInviteCode: 'MSR-230001',
    createdAt: '2026-12-31T00:00:00Z',
    updatedAt: '2026-12-31T00:00:00Z',
  });

  const loaded = await repo.load();
  assert.deepEqual(loaded, saved);
});

import fs from 'node:fs';
import path from 'node:path';
import { mergeRegistrationIntoEmptyProfileFields } from '../features/auth/studentRegistration.ts';
import type { MasariStudentProfile } from '../types/onboarding.ts';

function makeMinimalProfile(overrides: Partial<MasariStudentProfile> = {}): MasariStudentProfile {
  return {
    full_name: '',
    email: 'zayed@example.ae',
    email_read_only: true,
    phone_number: '',
    country_of_residence: '',
    preferred_language: 'en',
    education_level: '',
    career_interests: [],
    institution: '',
    major_or_course: '',
    graduation_year: null,
    academic_achievements: [],
    internship_experience: [],
    has_no_internship_experience: false,
    employment_experience: [],
    has_no_employment_experience: false,
    skills: [],
    projects: [],
    certifications: [],
    languages_spoken: [],
    linkedin_url: '',
    portfolio_or_github_url: '',
    career_goals: [],
    preferred_job_location: '',
    preferred_job_type: '',
    cv_document_ids: [],
    additional_information: '',
    additional_information_updated_at: null,
    onboarding_status: 'in_progress',
    onboarding_completed: false,
    missing_mandatory_fields: [],
    missing_field_details: [],
    completion_percentage: 20,
    last_onboarding_topic: '',
    created_at: '2026-12-31T00:00:00Z',
    updated_at: '2026-12-31T00:00:00Z',
    ...overrides,
  };
}

test('mergeRegistrationIntoEmptyProfileFields fills empty fields, never overwrites non-empty backend fields, and blocks cross-email reuse', () => {
  const reg: StudentPreRegistration = {
    registrationId: 'reg-merge',
    fullName: 'Zayed From Reg',
    studentEmail: 'zayed@example.ae',
    mobileWithCountryCode: '+971501234567',
    age: 20,
    ageGroup: '18_plus',
    countryOfResidence: 'United Arab Emirates',
    educationLevel: 'undergraduate',
    requiresParentConsent: false,
    adultMonitoringEnabled: false,
    createdAt: '2026-12-31T00:00:00Z',
    updatedAt: '2026-12-31T00:00:00Z',
  };

  // Empty backend fields get filled when email matches
  const merged = mergeRegistrationIntoEmptyProfileFields(makeMinimalProfile(), reg);
  assert.equal(merged.full_name, 'Zayed From Reg');
  assert.equal(merged.phone_number, '+971501234567');
  assert.equal(merged.country_of_residence, 'United Arab Emirates');
  assert.equal(merged.education_level, 'undergraduate');

  // Non-empty backend fields are NEVER overwritten
  const withBackendData = makeMinimalProfile({
    full_name: 'Zayed Backend Name',
    phone_number: '+971509999999',
    country_of_residence: 'Abu Dhabi, UAE',
    education_level: 'graduate',
  });
  const preserved = mergeRegistrationIntoEmptyProfileFields(withBackendData, reg);
  assert.equal(preserved.full_name, 'Zayed Backend Name');
  assert.equal(preserved.phone_number, '+971509999999');
  assert.equal(preserved.country_of_residence, 'Abu Dhabi, UAE');
  assert.equal(preserved.education_level, 'graduate');

  // Cached registration from another email is NEVER reused
  const otherUserProfile = makeMinimalProfile({ email: 'other@example.ae' });
  const isolated = mergeRegistrationIntoEmptyProfileFields(otherUserProfile, reg);
  assert.equal(isolated.full_name, '');
  assert.equal(isolated.phone_number, '');
});

test('sign-out clears active draft summary without deleting email-isolated registration drafts', async () => {
  const store = new Map<string, string>();
  const repo = studentRegistrationRepository({
    getItem: async (k) => store.get(k) ?? null,
    setItem: async (k, v) => {
      store.set(k, v);
    },
  });

  await repo.save({
    registrationId: 'reg-u1',
    fullName: 'User One',
    studentEmail: 'user1@example.ae',
    mobileWithCountryCode: '+971501111111',
    age: 16,
    ageGroup: '15_17',
    countryOfResidence: 'United Arab Emirates',
    educationLevel: 'higher_secondary',
    requiresParentConsent: true,
    adultMonitoringEnabled: true,
    parentName: 'Parent One',
    parentRelationship: 'mother',
    parentEmail: 'parent1@example.ae',
    parentMobile: '+971502222222',
    linkedInviteCode: 'MSR-U10001',
    createdAt: '2026-12-31T00:00:00Z',
    updatedAt: '2026-12-31T00:00:00Z',
  });

  assert.equal((await repo.load())?.studentEmail, 'user1@example.ae');

  // Simulate sign-out cleanup
  await repo.clearActiveDraft();
  assert.equal(await repo.load(), null);
  // Email-isolated draft remains intact if user resumes later
  assert.equal((await repo.loadForEmail('user1@example.ae'))?.studentEmail, 'user1@example.ae');
});

test('login.tsx renders only one Parent Portal entry button', () => {
  const loginSource = fs.readFileSync(
    path.resolve(process.cwd(), 'app/(auth)/login.tsx'),
    'utf8',
  );
  const matches = loginSource.match(/\/\(parent\)\/auth/g) ?? [];
  assert.equal(matches.length, 1);
});
