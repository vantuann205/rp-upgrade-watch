import fs from 'node:fs/promises';
import path from 'node:path';

const REPOS = [
  'rocket-pool/smartnode',
  'ethereum/go-ethereum',
  'NethermindEth/nethermind',
  'besu-eth/besu',
  'paradigmxyz/reth',
  'erigontech/erigon',
  'sigp/lighthouse',
  'OffchainLabs/prysm',
  'Consensys/teku',
  'status-im/nimbus-eth2',
  'ChainSafe/lodestar',
];

const token = process.env.GITHUB_TOKEN;
const headers = {
  accept: 'application/vnd.github+json',
  'user-agent': 'rp-upgrade-watch-snapshot-bot',
  ...(token ? { authorization: `Bearer ${token}` } : {}),
};

const snapshot = {
  generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  repos: {},
};

for (const repo of REPOS) {
  const url = `https://api.github.com/repos/${repo}/releases?per_page=30`;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${repo}: HTTP ${res.status}`);
  }
  const raw = await res.json();
  snapshot.repos[repo] = raw
    .filter((r) => !r.draft && typeof r.tag_name === 'string')
    .map((r) => ({
      tag: r.tag_name,
      name: r.name || r.tag_name,
      publishedAt: r.published_at ?? '',
      prerelease: Boolean(r.prerelease),
      url: r.html_url || `https://github.com/${repo}/releases`,
      body: (r.body ?? '').slice(0, 4000),
    }));
  console.log(`${repo}: ${snapshot.repos[repo].length} releases`);
}

const outPath = path.resolve(process.cwd(), 'src/data/snapshot.json');
await fs.writeFile(outPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
console.log(`Updated ${outPath}`);
