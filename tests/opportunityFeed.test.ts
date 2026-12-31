import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { applicationLinkFor, selectHomeOpportunityFeed, diverseExplore, exploreKind } from '../features/home/opportunityFeed.ts';
import type { VerifiedOpportunityItem } from '../services/homepageApi.ts';

function opportunity(id: string): VerifiedOpportunityItem {
  return { id, title: id };
}

describe('Home opportunity feed selection', () => {
  it('does not show unrelated catalogue items when there are no personalized matches', () => {
    assert.deepEqual(selectHomeOpportunityFeed([]), { items: [] });
  });

  it('does not imply applications are open on recurring, upcoming or information-only pages', () => {
    const page = { ...opportunity('programme'), official_url: 'https://example.org/programme' };
    const application = { ...page, application_url: 'https://example.org/apply' };
    assert.equal(applicationLinkFor({ ...page, lifecycle_status: 'active' }), null);
    for (const lifecycle_status of ['recurring', 'upcoming', 'expired', undefined]) {
      assert.equal(applicationLinkFor({ ...application, lifecycle_status }), null);
    }
    assert.equal(applicationLinkFor({ ...application, lifecycle_status: 'active' }), application.application_url);
  });

  it('surfaces the best available match of each kind before additional jobs without inventing records', () => {
    const items=['job','government_employment','hackathon','research_programme','technical_competition'].map((category,i)=>({...opportunity(String(i)), category}));
    assert.deepEqual(diverseExplore(items).map(x=>x.id), ['0','2','3','1','4']);
    assert.equal(exploreKind(items[4]!), 'competition');
    assert.deepEqual(diverseExplore([]), []);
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
