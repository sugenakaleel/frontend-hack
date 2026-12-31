import type {
  ParentPortalState,
  ParentRelationship,
  StudentAgeGroup,
} from '@/features/parent/parentTypes';
import type {
  EducationLevelCode,
  MasariStudentProfile,
} from '@/types/onboarding';

export const STUDENT_REGISTRATION_STORAGE_KEY = 'masari.student.registration.v1';

export const MIN_STUDENT_AGE = 15;
export const MAX_STUDENT_AGE = 120;

export interface StudentPreRegistration {
  readonly registrationId: string;
  readonly fullName: string;
  readonly studentEmail: string;
  readonly mobileWithCountryCode: string;
  readonly age: number;
  readonly ageGroup: StudentAgeGroup;
  readonly countryOfResidence: string;
  readonly educationLevel: EducationLevelCode;
  readonly requiresParentConsent: boolean;
  readonly adultMonitoringEnabled: boolean;
  readonly parentName?: string;
  readonly parentRelationship?: ParentRelationship;
  readonly parentEmail?: string;
  readonly parentMobile?: string;
  readonly linkedInviteCode?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface StudentRegistrationStoreData {
  readonly activeDraftEmail: string | null;
  readonly byEmail: Readonly<Record<string, StudentPreRegistration>>;
}

export interface StudentRegistrationInput {
  readonly fullName: string;
  readonly studentEmail: string;
  readonly mobileWithCountryCode: string;
  readonly ageText: string;
  readonly countryOfResidence: string;
  readonly educationLevel: EducationLevelCode;
  readonly adultMonitoringEnabled: boolean;
  readonly parentName?: string;
  readonly parentRelationship?: ParentRelationship;
  readonly parentEmail?: string;
  readonly parentMobile?: string;
}

export type RegistrationValidationErrorCode =
  | 'missing_full_name'
  | 'invalid_student_email'
  | 'invalid_mobile'
  | 'invalid_age'
  | 'missing_country'
  | 'missing_education_level'
  | 'missing_parent_name'
  | 'invalid_parent_email'
  | 'same_student_parent_email'
  | 'missing_parent_mobile';

export interface RegistrationValidationResult {
  readonly valid: boolean;
  readonly errorCode?: RegistrationValidationErrorCode;
  readonly normalizedAge?: number;
  readonly requiresParentConsent?: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses a numeric age (supports Latin & Arabic-Indic digits).
 * Enforces minimum age 15 and allows up to 120 (no upper restriction below 120).
 */
export function parseNumericAge(raw: string): number | null {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
  if (!/^\d{1,3}$/.test(normalized)) return null;
  const age = Number(normalized);
  if (!Number.isInteger(age) || age < MIN_STUDENT_AGE || age > MAX_STUDENT_AGE) {
    return null;
  }
  return age;
}

export function validateStudentRegistration(
  input: StudentRegistrationInput,
): RegistrationValidationResult {
  if (input.fullName.trim().length < 2) {
    return { valid: false, errorCode: 'missing_full_name' };
  }

  const studentEmail = input.studentEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(studentEmail)) {
    return { valid: false, errorCode: 'invalid_student_email' };
  }

  const mobileClean = input.mobileWithCountryCode.trim();
  const digitsOnly = mobileClean.replace(/[^\d]/g, '');
  if (!mobileClean.startsWith('+') || digitsOnly.length < 8) {
    return { valid: false, errorCode: 'invalid_mobile' };
  }

  const age = parseNumericAge(input.ageText);
  if (age === null) {
    return { valid: false, errorCode: 'invalid_age' };
  }

  if (input.countryOfResidence.trim().length < 2) {
    return { valid: false, errorCode: 'missing_country' };
  }

  if (!input.educationLevel) {
    return { valid: false, errorCode: 'missing_education_level' };
  }

  const requiresParentConsent = age < 18;
  const needsParentDetails = requiresParentConsent || input.adultMonitoringEnabled;

  if (needsParentDetails) {
    if (!input.parentName || input.parentName.trim().length < 2) {
      return { valid: false, errorCode: 'missing_parent_name' };
    }
    const parentEmail = (input.parentEmail ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(parentEmail)) {
      return { valid: false, errorCode: 'invalid_parent_email' };
    }
    if (parentEmail === studentEmail) {
      return { valid: false, errorCode: 'same_student_parent_email' };
    }
    const parentDigits = (input.parentMobile ?? '').replace(/[^\d]/g, '');
    if (parentDigits.length < 8) {
      return { valid: false, errorCode: 'missing_parent_mobile' };
    }
  }

  return {
    valid: true,
    normalizedAge: age,
    requiresParentConsent,
  };
}

/**
 * FRONTEND DEMO ONLY: Checks local AsyncStorage invitation state for demo gating.
 * Does NOT constitute secure backend verification. Tejas's backend must enforce
 * server-side minor consent approval before issuing an active student session.
 */
export function checkDemoParentConsentStatus(
  registration: StudentPreRegistration | null,
  portalState: ParentPortalState | null,
): {
  readonly allowed: boolean;
  readonly verificationSource: 'demo_local_state';
  readonly reason?:
    | 'not_registered'
    | 'pending_parent_consent'
    | 'parent_declined';
  readonly consentStatus?: 'pending' | 'approved' | 'declined' | 'revoked';
} {
  if (!registration) {
    return {
      allowed: false,
      verificationSource: 'demo_local_state',
      reason: 'not_registered',
    };
  }
  if (!registration.requiresParentConsent) {
    return {
      allowed: true,
      verificationSource: 'demo_local_state',
    };
  }

  const invite =
    portalState?.invitations.find(
      (i) =>
        i.inviteCode === registration.linkedInviteCode ||
        i.studentUid === registration.registrationId,
    ) ?? null;

  if (!invite || invite.consentStatus === 'pending') {
    return {
      allowed: false,
      verificationSource: 'demo_local_state',
      reason: 'pending_parent_consent',
      consentStatus: 'pending',
    };
  }
  if (invite.consentStatus === 'declined' || invite.consentStatus === 'revoked') {
    return {
      allowed: false,
      verificationSource: 'demo_local_state',
      reason: 'parent_declined',
      consentStatus: invite.consentStatus,
    };
  }
  return {
    allowed: true,
    verificationSource: 'demo_local_state',
    consentStatus: 'approved',
  };
}

/**
 * Strict email match check: returns false if registration or Google email is missing,
 * or if the two emails differ (case-insensitive).
 */
export function doesGoogleEmailMatchRegistration(
  registration: StudentPreRegistration | null,
  googleEmail: string | null | undefined,
): boolean {
  if (!registration || !registration.studentEmail.trim()) return false;
  if (!googleEmail || !googleEmail.trim()) return false;
  return (
    registration.studentEmail.trim().toLowerCase() ===
    googleEmail.trim().toLowerCase()
  );
}

/**
 * Evaluates whether Google Sign-In may proceed on the login screen.
 * - Returning user (no local pre-registration): allowed to sign in normally.
 * - Registered student: must pass demo minor-consent check AND, if a signed-in
 *   Google email is present, it must strictly match the registered student email.
 */
export function evaluateLoginGate(params: {
  readonly registration: StudentPreRegistration | null;
  readonly portalState: ParentPortalState | null;
  readonly googleEmail?: string | null;
  readonly requireRegisteredEmailMatch?: boolean;
}): {
  readonly allowed: boolean;
  readonly mode: 'returning_user' | 'registered_student';
  readonly reason?:
    | 'pending_parent_consent'
    | 'parent_declined'
    | 'missing_google_email'
    | 'email_mismatch';
  readonly consentStatus?: 'pending' | 'approved' | 'declined' | 'revoked';
} {
  const { registration, portalState, googleEmail, requireRegisteredEmailMatch } = params;
  if (!registration) {
    return { allowed: true, mode: 'returning_user' };
  }

  const consent = checkDemoParentConsentStatus(registration, portalState);
  if (!consent.allowed) {
    return {
      allowed: false,
      mode: 'registered_student',
      reason:
        consent.reason === 'parent_declined'
          ? 'parent_declined'
          : 'pending_parent_consent',
      consentStatus: consent.consentStatus,
    };
  }

  if (requireRegisteredEmailMatch || (googleEmail !== undefined && googleEmail !== null)) {
    if (!googleEmail || !googleEmail.trim()) {
      return {
        allowed: false,
        mode: 'registered_student',
        reason: 'missing_google_email',
        consentStatus: consent.consentStatus,
      };
    }
    if (!doesGoogleEmailMatchRegistration(registration, googleEmail)) {
      return {
        allowed: false,
        mode: 'registered_student',
        reason: 'email_mismatch',
        consentStatus: consent.consentStatus,
      };
    }
  }

  return {
    allowed: true,
    mode: 'registered_student',
    consentStatus: consent.consentStatus,
  };
}

/**
 * Safely merges pre-registration identity fields ONLY into empty/missing fields of
 * the backend profile, and ONLY when the registration's studentEmail matches
 * the authenticated profile's email. Never overwrites non-empty backend data.
 */
export function mergeRegistrationIntoEmptyProfileFields(
  profile: MasariStudentProfile,
  registration: StudentPreRegistration | null,
): MasariStudentProfile {
  if (!doesGoogleEmailMatchRegistration(registration, profile.email) || !registration) {
    return profile;
  }
  return {
    ...profile,
    full_name: profile.full_name?.trim()
      ? profile.full_name
      : registration.fullName.trim(),
    phone_number: profile.phone_number?.trim()
      ? profile.phone_number
      : registration.mobileWithCountryCode.trim(),
    country_of_residence: profile.country_of_residence?.trim()
      ? profile.country_of_residence
      : registration.countryOfResidence.trim(),
    education_level: profile.education_level
      ? profile.education_level
      : registration.educationLevel,
  };
}

function normalizeStore(raw: unknown): StudentRegistrationStoreData {
  if (!raw || typeof raw !== 'object') {
    return { activeDraftEmail: null, byEmail: {} };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.studentEmail === 'string' && typeof obj.registrationId === 'string') {
    const legacy = obj as unknown as StudentPreRegistration;
    const key = legacy.studentEmail.trim().toLowerCase();
    return {
      activeDraftEmail: key,
      byEmail: { [key]: legacy },
    };
  }
  const byEmail =
    obj.byEmail && typeof obj.byEmail === 'object'
      ? (obj.byEmail as Record<string, StudentPreRegistration>)
      : {};
  const activeDraftEmail =
    typeof obj.activeDraftEmail === 'string'
      ? obj.activeDraftEmail.trim().toLowerCase()
      : null;
  return { activeDraftEmail, byEmail };
}

export function studentRegistrationRepository(storage: {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
  removeItem?(k: string): Promise<void>;
}) {
  async function loadStore(): Promise<StudentRegistrationStoreData> {
    const raw = await storage.getItem(STUDENT_REGISTRATION_STORAGE_KEY);
    if (!raw) return { activeDraftEmail: null, byEmail: {} };
    try {
      return normalizeStore(JSON.parse(raw));
    } catch {
      return { activeDraftEmail: null, byEmail: {} };
    }
  }

  return {
    async load(): Promise<StudentPreRegistration | null> {
      const store = await loadStore();
      if (!store.activeDraftEmail) return null;
      return store.byEmail[store.activeDraftEmail] ?? null;
    },
    async loadForEmail(email: string | null | undefined): Promise<StudentPreRegistration | null> {
      const key = email?.trim().toLowerCase();
      if (!key) return null;
      const store = await loadStore();
      return store.byEmail[key] ?? null;
    },
    async save(reg: StudentPreRegistration): Promise<StudentPreRegistration> {
      const key = reg.studentEmail.trim().toLowerCase();
      const store = await loadStore();
      const next: StudentRegistrationStoreData = {
        activeDraftEmail: key,
        byEmail: {
          ...store.byEmail,
          [key]: reg,
        },
      };
      await storage.setItem(STUDENT_REGISTRATION_STORAGE_KEY, JSON.stringify(next));
      return reg;
    },
    async clearActiveDraft(): Promise<void> {
      const store = await loadStore();
      if (!store.activeDraftEmail) return;
      const next: StudentRegistrationStoreData = {
        activeDraftEmail: null,
        byEmail: store.byEmail,
      };
      await storage.setItem(STUDENT_REGISTRATION_STORAGE_KEY, JSON.stringify(next));
    },
    async clear(): Promise<void> {
      if (storage.removeItem) {
        await storage.removeItem(STUDENT_REGISTRATION_STORAGE_KEY);
      } else {
        await storage.setItem(STUDENT_REGISTRATION_STORAGE_KEY, '');
      }
    },
  };
}
