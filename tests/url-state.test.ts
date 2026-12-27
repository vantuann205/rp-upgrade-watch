import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseStackQuery, serializeStackQuery } from '../src/lib/url-state.ts';

describe('url-state', () => {
  it('round-trips valid stack preset parameters', () => {
    const qs = serializeStackQuery({
      elRepo: 'NethermindEth/nethermind',
      clRepo: 'Consensys/teku',
      snFrom: 'v1.25.1',
      snTo: 'v1.25.4',
      includePre: true,
      query: 'pectra',
      filter: 'security',
      view: 'compact',
    });
    assert.deepEqual(parseStackQuery(qs), {
      elRepo: 'NethermindEth/nethermind',
      clRepo: 'Consensys/teku',
      snFrom: 'v1.25.1',
      snTo: 'v1.25.4',
      includePre: true,
      query: 'pectra',
      filter: 'security',
      view: 'compact',
    });
  });

  it('drops disallowed repos, bad tags, and unknown filters', () => {
    const parsed = parseStackQuery('?el=evil/repo&snFrom=../../x&filter=drop&view=grid');
    assert.deepEqual(parsed, {});
  });
});
