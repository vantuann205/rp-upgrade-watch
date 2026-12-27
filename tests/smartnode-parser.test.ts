import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractClientMentions } from '../src/lib/smartnode-parser.ts';

describe('smartnode client mention parser', () => {
  it('extracts bundled EL and CL versions from release notes', () => {
    const body = `
### Execution Clients
- Updated Geth to v1.17.12
- Updated Besu to 26.12.1
- Updated Reth to v2.12.1
- Updated Erigon to v3.9.0
### Consensus Clients
- Updated Lighthouse to v9.0.0
- Updated Nimbus to v25.12.0
- Updated Lodestar to v2.1.1
`;
    const mentions = extractClientMentions(body);
    assert.deepEqual(
      mentions.map((m) => [m.client, m.version]),
      [
        ['Geth', 'v1.17.12'],
        ['Besu', '26.12.1'],
        ['Reth', 'v2.12.1'],
        ['Erigon', 'v3.9.0'],
        ['Lighthouse', 'v9.0.0'],
        ['Nimbus', 'v25.12.0'],
        ['Lodestar', 'v2.1.1'],
      ],
    );
  });

  it('returns empty array when no client versions are mentioned', () => {
    assert.deepEqual(extractClientMentions('Documentation tweaks only.'), []);
  });
});
