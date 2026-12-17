import type { MasariStudentProfilePatch, UploadedCvSummary } from '../types/onboarding.ts';

export function changedProfileFields(
  previous: MasariStudentProfilePatch,
  next: MasariStudentProfilePatch,
): MasariStudentProfilePatch {
  const changes: Record<string, unknown> = {};
  const clearFields: string[] = [];
  for (const [key, value] of Object.entries(next)) {
    if (key === 'clear_fields' || value === undefined || JSON.stringify(previous[key as keyof MasariStudentProfilePatch]) === JSON.stringify(value)) {
      continue;
    }
    changes[key] = value;
    if (value === '' || value === null || (Array.isArray(value) && value.length === 0)) {
      clearFields.push(key);
    }
  }
  // The backend retains this legacy alias unless it is explicitly cleared too.
  if ('portfolio_url' in changes || 'github_url' in changes) {
    changes.portfolio_or_github_url = next.portfolio_url || next.github_url || '';
    if (!changes.portfolio_or_github_url) clearFields.push('portfolio_or_github_url');
  }
  if (clearFields.length) changes.clear_fields = clearFields;
  return changes as MasariStudentProfilePatch;
}

export function validGraduationYear(raw: string): boolean {
  return raw.trim() === '' || (/^\d{4}$/.test(raw.trim()) && Number(raw) >= 1990 && Number(raw) <= 2040);
}

export function resumeConsentAge(input: string, consent: boolean, guardian: boolean): number | null {
  const digits = input.trim().replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0));
  const years = Number(digits);
  return /^\d{2,3}$/.test(digits) && years >= 13 && years <= 120 && consent && (years >= 18 || guardian) ? years : null;
}

export function validateResumeFile(file: { name: string; size?: number | null; mimeType?: string | null }): boolean {
  const name = file.name;
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 && /[^.]/.test(name.slice(0, dot)) ? name.slice(dot + 1).toLowerCase() : '';
  const expected = extension === 'pdf' ? 'application/pdf'
    : extension === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : null;
  const mimeType = file.mimeType?.split(';', 1)[0]?.trim().toLowerCase();
  return expected !== null && [...name].length <= 180 && !/[\\/"\r\n]/.test(name)
    && (!mimeType || mimeType === expected || mimeType === 'application/octet-stream'
      || (extension === 'docx' && (mimeType === 'application/zip' || mimeType === 'application/x-zip-compressed')))
    && (file.size == null || (file.size > 0 && file.size <= 5 * 1024 * 1024));
}

export function linkUploadedResume(attachedIds: readonly string[], library: readonly UploadedCvSummary[], uploaded: UploadedCvSummary) {
  return {
    cv_document_ids: [...new Set([...attachedIds, uploaded.document_id])],
    documents: [...library.filter((doc) => doc.document_id !== uploaded.document_id), uploaded],
  };
}

export function profileRecommendationKey(profile: Record<string, unknown>): string {
  return JSON.stringify([
    profile.education_level, profile.field_of_study, profile.major_or_course,
    profile.career_interests, profile.preferred_roles, profile.career_goals,
    profile.skills, profile.preferred_job_location, profile.preferred_job_type,
    profile.degree, profile.institution, profile.certifications, profile.languages_spoken,
    profile.graduation_year, profile.current_occupation, profile.projects,
    profile.internship_experience, profile.employment_experience,
    profile.has_no_internship_experience, profile.has_no_employment_experience,
    profile.academic_achievements, profile.cv_document_ids,
  ]);
}

export function createSerialMutationQueue(): <T>(mutation: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(mutation: () => Promise<T>): Promise<T> => {
    const result = tail.then(mutation);
    tail = result.catch(() => undefined);
    return result;
  };
}
