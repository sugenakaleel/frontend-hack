import type { VerifiedOpportunityItem } from '@/services/homepageApi';

export function applicationLinkFor(item: VerifiedOpportunityItem | null): string | null {
  return item?.lifecycle_status === 'active' && item.application_url && /^https:\/\//i.test(item.application_url)
    ? item.application_url : null;
}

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
