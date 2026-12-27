import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ALLOWED_REPOS, CLIENT_REPOS } from '../src/lib/clients.ts';
import {
  buildJsonReport,
  buildMarkdownReport,
  compareVersions,
  filterReleases,
  getReleasesBetween,
  matchesReleaseFilter,
  parseSemver,
  scanReleaseFlags,
  type ReleaseItem,
} from '../src/lib/diff.ts';

const SAMPLE_RELEASES: ReleaseItem[] = [
  {
    tag: 'v1.15.2-rc.1',
    name: 'v1.15.2-rc.1',
    publishedAt: '2026-12-20T00:00:00Z',
    prerelease: true,
    url: 'https://github.com/rocket-pool/smartnode/releases/tag/v1.15.2-rc.1',
    body: 'Pre-release candidate.',
  },
  {
    tag: 'v1.15.1',
    name: 'v1.15.1',
    publishedAt: '2026-12-15T00:00:00Z',
    prerelease: false,
    url: 'https://github.com/rocket-pool/smartnode/releases/tag/v1.15.1',
    body: 'Critical security patch for DoS vulnerability.\nBreaking change: removed legacy flag.',
  },
  {
    tag: 'v1.15.0',
    name: 'v1.15.0',
    publishedAt: '2026-12-01T00:00:00Z',
    prerelease: false,
    url: 'https://github.com/rocket-pool/smartnode/releases/tag/v1.15.0',
    body: 'Added Pectra hard fork prep.\nDeprecated old engine api option.',
  },
  {
    tag: 'v1.14.9',
    name: 'v1.14.9',
    publishedAt: '2026-11-10T00:00:00Z',
    prerelease: false,
    url: 'https://github.com/rocket-pool/smartnode/releases/tag/v1.14.9',
    body: 'Minor maintenance release.',
  },
];

describe('clients allowlist', () => {
  it('tracks Smartnode and 10 EL/CL clients with unique repo slugs', () => {
    assert.equal(CLIENT_REPOS.length, 11);
    assert.equal(ALLOWED_REPOS.size, 11);
    assert.equal(ALLOWED_REPOS.has('rocket-pool/smartnode'), true);
    assert.equal(ALLOWED_REPOS.has('ChainSafe/lodestar'), true);
    assert.equal(ALLOWED_REPOS.has('paradigmxyz/reth'), true);
    assert.equal(ALLOWED_REPOS.has('erigontech/erigon'), true);
    assert.equal(ALLOWED_REPOS.has('evil/repo'), false);
  });
});

describe('semver parsing and comparison', () => {
  it('parses v-prefixed, unprefixed, and prerelease tags', () => {
    assert.deepEqual(parseSemver('v1.17.12'), {
      major: 1,
      minor: 17,
      patch: 12,
      prerelease: null,
    });
    assert.deepEqual(parseSemver('26.12.1'), {
      major: 26,
      minor: 12,
      patch: 1,
      prerelease: null,
    });
    assert.deepEqual(parseSemver('v7.4.1-rc.0'), {
      major: 7,
      minor: 4,
      patch: 1,
      prerelease: 'rc.0',
    });
    assert.equal(parseSemver('nightly'), null);
  });

  it('orders stable releases above prereleases with same core version', () => {
    assert.ok((compareVersions('v1.15.2', 'v1.15.2-rc.1') ?? 0) > 0);
    assert.ok((compareVersions('v1.15.0', 'v1.14.9') ?? 0) > 0);
    assert.equal(compareVersions('nightly', 'v1.0.0'), null);
  });
});

describe('filterReleases & getReleasesBetween', () => {
  it('excludes prereleases and nightly tags when includePrerelease is false', () => {
    const withNightly: ReleaseItem[] = [
      ...SAMPLE_RELEASES,
      {
        tag: 'nightly',
        name: 'nightly',
        publishedAt: '2026-12-27T00:00:00Z',
        prerelease: false,
        url: 'https://github.com/status-im/nimbus-eth2/releases/tag/nightly',
        body: '',
      },
    ];
    const stable = filterReleases(withNightly, false);
    assert.deepEqual(
      stable.map((r) => r.tag),
      ['v1.15.1', 'v1.15.0', 'v1.14.9'],
    );
  });

  it('slices skipped releases strictly above fromTag up to toTag', () => {
    const skipped = getReleasesBetween(SAMPLE_RELEASES, 'v1.14.9', 'v1.15.1');
    assert.deepEqual(
      skipped.map((r) => r.tag),
      ['v1.15.1', 'v1.15.0'],
    );
  });

  it('returns empty array when current equals target or fromTag is newer', () => {
    assert.deepEqual(getReleasesBetween(SAMPLE_RELEASES, 'v1.15.1', 'v1.15.1'), []);
    assert.deepEqual(getReleasesBetween(SAMPLE_RELEASES, 'v1.15.1', 'v1.14.9'), []);
  });
});

describe('scanReleaseFlags', () => {
  it('extracts security, breaking, required, hardfork, and deprecated flags with excerpts', () => {
    const flags = scanReleaseFlags(
      'Critical security patch for DoS vulnerability.\nBreaking change: removed legacy flag.\nDeprecated old engine api option.',
    );
    const kinds = flags.map((f) => f.kind);
    assert.equal(kinds.includes('security'), true);
    assert.equal(kinds.includes('breaking'), true);
    assert.equal(kinds.includes('required'), true);
    assert.equal(kinds.includes('deprecated'), true);
    assert.equal(kinds.includes('mev'), true);
    assert.ok(flags[0]?.excerpt.length > 0);
  });

  it('returns empty list for routine bodies', () => {
    assert.deepEqual(scanReleaseFlags('Minor refactor and typo fixes.'), []);
  });

  it('ignores negated breaking-change statements and strips markdown formatting', () => {
    const flags = scanReleaseFlags(
      '### Engine API\n:warning: **There are no breaking changes in this release.**\nUpdated Engine API payload validation.',
    );
    const kinds = flags.map((f) => f.kind);
    assert.equal(kinds.includes('breaking'), false);
    assert.equal(kinds.includes('mev'), true);
    const mevFlag = flags.find((f) => f.kind === 'mev');
    assert.match(mevFlag?.excerpt ?? '', /Engine API payload validation/);
    assert.doesNotMatch(mevFlag?.excerpt ?? '', /\*\*|:warning:/);
  });
});

describe('report exports', () => {
  const payload = {
    generatedAt: '2026-12-27T14:00:00Z',
    dataSource: 'Bundled snapshot fallback',
    entries: [
      {
        repo: 'rocket-pool/smartnode',
        label: 'Rocket Pool Smartnode',
        layer: 'smartnode',
        fromTag: 'v1.14.9',
        toTag: 'v1.15.1',
        releases: [
          {
            tag: 'v1.15.1',
            name: 'v1.15.1',
            publishedAt: '2026-12-15T00:00:00Z',
            url: 'https://github.com/rocket-pool/smartnode/releases/tag/v1.15.1',
            flags: scanReleaseFlags('Critical security patch.'),
          },
        ],
      },
    ],
  };

  it('builds valid JSON report with read-only disclaimer and official links', () => {
    const parsed = JSON.parse(buildJsonReport(payload));
    assert.equal(parsed.readOnly, true);
    assert.equal(parsed.officialDocs.updates, 'https://docs.rocketpool.net/node-staking/updates');
    assert.equal(parsed.entries[0].releases[0].tag, 'v1.15.1');
  });

  it('builds Markdown report containing version range, flags, and manual CLI commands', () => {
    const md = buildMarkdownReport(payload);
    assert.match(md, /RP Upgrade Watch/);
    assert.match(md, /rocketpool service version/);
    assert.match(md, /rocketpool update/);
    assert.match(md, /SECURITY/);
  });
});

describe('matchesReleaseFilter', () => {
  const rel = {
    tag: 'v1.15.1',
    name: 'v1.15.1 Hotfix',
    flags: scanReleaseFlags('Critical security patch for DoS vulnerability.'),
  };

  it('filters by severity, flag kind, and search text', () => {
    assert.equal(matchesReleaseFilter(rel, 'DoS details', 'all', ''), true);
    assert.equal(matchesReleaseFilter(rel, 'DoS details', 'high', ''), true);
    assert.equal(matchesReleaseFilter(rel, 'DoS details', 'deprecated', ''), false);
    assert.equal(matchesReleaseFilter(rel, 'DoS details', 'security', 'hotfix'), true);
    assert.equal(matchesReleaseFilter(rel, 'DoS details', 'all', 'pectra'), false);
  });
});
