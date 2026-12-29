import type { MasariStudentProfile, StudentExperienceItem } from '../../types/onboarding';

export type CvTemplate = 'classic' | 'modern' | 'portrait';
export type CvContent = { name: string; contact: string[]; sections: { heading: string; lines: string[] }[] };
const clean = (values: readonly (string | undefined)[]) => [...new Set(values.map(v => v?.trim()).filter((v): v is string => !!v))];

export function profileCv(p: MasariStudentProfile, t: (key: string) => string): CvContent {
  const education = clean([p.degree || (p.education_level && t(`onboarding.edu_${p.education_level}`)), p.field_of_study || p.major_or_course, p.institution, p.graduation_year?.toString()]);
  const experience = (items: readonly StudentExperienceItem[]) => items.flatMap(e => clean([clean([e.role_title, e.organization, e.period]).join(' · '), e.description]));
  const section = (key: string, lines: readonly string[]) => ({ heading: t(`profileView.${key}`), lines: lines.map(s => s.trim()).filter(Boolean) });
  return {
    name: p.full_name.trim(),
    contact: clean([p.email, p.phone_number, p.country_of_residence, p.linkedin_url, p.github_url, p.portfolio_url, p.portfolio_or_github_url]),
    sections: [section('secEducation', education.length ? [education.join(' · ')] : []), section('secSkills', [clean(p.skills).join(', ')]),
      section('secWorkExperience', experience(p.employment_experience)), section('secInternshipExperience', experience(p.internship_experience)),
      section('secProjects', p.projects), section('secAchievements', p.academic_achievements), section('secCertifications', p.certifications),
      section('secLanguages', [clean(p.languages_spoken).join(', ')])].filter(s => s.lines.length),
  };
}

export function cvPdfRequest(content: CvContent, template: CvTemplate, language: 'en' | 'ar', photo: string | null) {
  return { ...content, template, language, ...(template === 'portrait' && photo ? { photo } : {}) };
}
