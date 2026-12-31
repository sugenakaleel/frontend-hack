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

export function tailoredCv(header: Pick<CvContent, 'name' | 'contact'>, role: string, facts: readonly { category: string; text: string }[], ar: boolean): CvContent {
  const labels: Record<string, [string,string]> = {summary:['Summary','النبذة'], skills:['Skills','المهارات'], experience:['Experience','الخبرة'], projects:['Projects','المشاريع'], education:['Education','التعليم'], certifications:['Certifications','الشهادات'], other:['Additional details','تفاصيل إضافية']};
  const groups = new Map<string, string[]>();
  const known = new Set([header.name, ...header.contact].map(s => s.trim().toLowerCase()));
  for (const fact of facts) {
    const text = fact.text.trim();
    if (!text || known.has(text.toLowerCase())) continue;
    known.add(text.toLowerCase());
    const heading = (labels[fact.category] ?? ['Additional details','تفاصيل إضافية'])[ar ? 1 : 0]!;
    groups.set(heading, [...(groups.get(heading) ?? []), text]);
  }
  return { ...header, sections: [{heading: ar ? 'الدور المستهدف' : 'Target role', lines: [role]}, ...Array.from(groups, ([heading, lines]) => ({heading, lines}))] };
}

export function combineCv(primary: CvContent, profile: CvContent): CvContent {
  const normalize = (line:string) => line.trim().replace(/\s+/g, ' ').toLowerCase();
  const seen = new Set(primary.sections.flatMap(s => s.lines.map(normalize)));
  const sections = primary.sections.map(s => ({...s, lines:[...s.lines]}));
  for (const section of profile.sections) {
    const lines = section.lines.filter(line => {const key=normalize(line); if(seen.has(key)) return false; seen.add(key); return true;});
    if (!lines.length) continue;
    const existing=sections.find(s => normalize(s.heading)===normalize(section.heading));
    if(existing) existing.lines.push(...lines); else sections.push({...section,lines});
  }
  return {...primary, sections};
}

export function cvPdfRequest(content: CvContent, template: CvTemplate, language: 'en' | 'ar', photo: string | null) {
  return { ...content, template, language, ...(template === 'portrait' && photo ? { photo } : {}) };
}
