import type { VerifiedOpportunityItem } from '@/services/homepageApi';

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
