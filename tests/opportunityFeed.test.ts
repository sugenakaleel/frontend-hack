import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { selectHomeOpportunityFeed } from '../features/home/opportunityFeed.ts';
import type { VerifiedOpportunityItem } from '../services/homepageApi.ts';

function opportunity(id: string): VerifiedOpportunityItem {
  return { id, title: id };
}

describe('Home opportunity feed selection', () => {
  it('does not show unrelated catalogue items when there are no personalized matches', () => {
    assert.deepEqual(selectHomeOpportunityFeed([]), { items: [] });
  });

  it('prefers personalized matches and limits Home to five cards', () => {
    const recommendations = Array.from({ length: 6 }, (_, index) =>
      opportunity(`recommendation-${index}`),
    );

    assert.deepEqual(
      selectHomeOpportunityFeed(recommendations),
      { items: recommendations.slice(0, 5) },
    );
  });
});
