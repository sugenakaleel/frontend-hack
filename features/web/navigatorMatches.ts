import type { VerifiedOpportunityItem } from '../../services/homepageApi';
import type { MasariStudentProfile } from '../../types/onboarding';
import { forEducation } from '../home/educationFit.ts';

export type Programme = { id:string; title:string; employer?:string; location?:string; description?:string; skills?:string[]; status:string; verification_status:string; source_retrieval_status:string; source_url:string; application_url?:string; current_intake_confirmed?:boolean; deadline?:string };
type Profile = Pick<MasariStudentProfile,'education_level'|'skills'|'career_interests'|'preferred_roles'|'preferred_job_location'> & {institution?:string};
export type NavigatorItem = VerifiedOpportunityItem & { navigator:true; nafis:boolean };
const text = (s:string)=>s.toLowerCase().replace(/[-_]/g,' ');
export function navigatorMatches(rows:readonly Programme[], profile:Profile|null, today=new Date().toISOString().slice(0,10)):NavigatorItem[] {
  if(!profile?.education_level)return [];
  const school=['higher_secondary','secondary_school'].includes(profile.education_level);
  const signals=[...profile.career_interests,...profile.skills,...(profile.preferred_roles??[])].map(text).filter(s=>s.length>=3);
  return rows.flatMap(row=>{
    if(!row.id || !row.title || row.verification_status!=='verified' || row.source_retrieval_status!=='success' || !['recurring','active'].includes(row.status) || !/^https:\/\//i.test(row.source_url) || (row.deadline && row.deadline.slice(0,10)<today))return [];
    const title=text(row.title), evidence=text([row.title,row.description,...(row.skills??[])].join(' '));
    const schoolEntry=/grade 12|high school|secondary (school|education)|school leaver|first.time student/.test(evidence);
    const nafis=/\bnafis\b|نافس/i.test([row.title,row.employer,row.description,row.source_url].join(' '));
    if(school && (/year [2-9] onwards|dean.s list|chancellor.s list|\bgraduate (programme|program|financial aid|scholarship)|\balumni\b/.test(title) || (!schoolEntry && /continuing students|currently enrolled|maintain at least a .*cgpa/.test(evidence))))return [];
    const uaeSchool=/\b(dubai|sharjah|abu dhabi|ajman|fujairah|ras al khaimah|umm al quwain|uae|united arab emirates)\b/i.test(profile.institution??'');
    if(school && uaeSchool && /secondary education outside (?:the )?uae/.test(evidence))return [];
    const terms=signals.filter(s=>evidence.includes(s));
    if(school && !nafis && !terms.length && /\b(dental|nursing|pharmacy|midwifery)\b/.test(title))return [];
    // Navigator ranks using career context, but school visitors also need evidence of an entry pathway.
    if(school && !schoolEntry && !terms.length && !nafis)return [];
    const fit=forEducation([{title:row.title,required_qualifications:row.skills}],profile.education_level); if(!fit.length)return [];
    const category=/scholarship|tuition|financial aid|منحة/.test(title)?'scholarship':/internship/.test(title)?'internship':/training|apprentice/.test(title)?'training_programme':/hackathon|competition/.test(title)?'competition':/graduate/.test(title)?'graduate_programme':'programme';
    const active=row.status==='active' && row.current_intake_confirmed===true;
    const en=school && schoolEntry?'School-leaver pathway.':terms.length?`Related to ${terms[0]}.`:'Programme to explore.';
    const ar=school && schoolEntry?'مسار لخريجي المدارس.':terms.length?`مرتبط باهتمامك: ${terms[0]}.`:'برنامج للاستكشاف.';
    const item:NavigatorItem={navigator:true,nafis,id:row.id,title:row.title,organization:row.employer,location:row.location,category,summary:row.description,eligibility:row.skills?.join(' '),verification_status:'verified',official_url:row.source_url,lifecycle_status:active?'active':'recurring',application_url:active?row.application_url:undefined,application_deadline:active?row.deadline:undefined,match_reason_en:`${en} ${active?'Check eligibility with the provider.':'Recurring programme; check intake dates and eligibility.'}`,match_reason_ar:`${ar} ${active?'تحقّق من شروط الأهلية لدى الجهة.':'برنامج دوري؛ تحقّق من المواعيد وشروط الأهلية.'}`};
    return [{item,score:terms.length*3+Number(school && schoolEntry)*3+Number(active)+Number(!!profile.preferred_job_location && text(row.location||'').includes(text(profile.preferred_job_location)))}];
  }).sort((a,b)=>b.score-a.score).map(r=>r.item);
}
export function mergeMatches(...groups:ReadonlyArray<readonly VerifiedOpportunityItem[]>):VerifiedOpportunityItem[]{
  const ids=new Set<string>(),titles=new Set<string>();return groups.flat().filter(r=>{const title=text(r.title).trim(); if(ids.has(r.id)||titles.has(title))return false; ids.add(r.id);titles.add(title);return true;});
}
