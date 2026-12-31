import type { VerifiedOpportunityItem } from '@/services/homepageApi';

export function applicationLinkFor(item: VerifiedOpportunityItem | null): string | null {
  return item?.lifecycle_status === 'active' && item.application_url && /^https:\/\//i.test(item.application_url)
    ? item.application_url : null;
}

const categories = {
  competition: /hackathon|mlh_event|competition/, internship: /internship/, scholarship: /scholarship/,
  graduate: /graduate/, job: /job|employment/, training: /training|apprenticeship/,
  research: /research|university/, events: /conference|career_fair/, community: /volunteer|entrepreneur/,
};
export function exploreKind(item: VerifiedOpportunityItem): string {
  const kind = [item.category,item.record_type].filter(Boolean).join(' ').toLowerCase();
  return Object.entries(categories).find(([,pattern])=>pattern.test(kind))?.[0] ?? (kind || 'other');
}
// Surface the strongest match in each category first; retain the server's ranking within each category.
export function diverseExplore(items: readonly VerifiedOpportunityItem[]): VerifiedOpportunityItem[] {
  const seen = new Set<string>(), first: VerifiedOpportunityItem[] = [], rest: VerifiedOpportunityItem[] = [];
  for(const item of items){const kind=exploreKind(item); (seen.has(kind)?rest:first).push(item); seen.add(kind);}
  return [...first,...rest];
}
export const extraExploreFilters = [
  ['nafis','Nafis programmes','برامج نافس'], ['training','Training & apprenticeships','التدريب والتلمذة'],
  ['research','Research & university','البحث والفرص الجامعية'], ['events','Fairs & conferences','المعارض والمؤتمرات'],
  ['community','Volunteering & entrepreneurship','التطوع وريادة الأعمال'],
] as const;

export interface HomeOpportunityFeed {
  readonly items: readonly VerifiedOpportunityItem[];
}

export function selectHomeOpportunityFeed(
  recommendations: readonly VerifiedOpportunityItem[],
): HomeOpportunityFeed {
  return {
    items: recommendations.slice(0, 5),
  };
}
