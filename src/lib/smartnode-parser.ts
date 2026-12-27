export interface ClientVersionMention {
  client: string;
  repo: string;
  version: string;
}

const CLIENT_PATTERNS: ReadonlyArray<{ client: string; repo: string; regex: RegExp }> = [
  { client: 'Geth', repo: 'ethereum/go-ethereum', regex: /\bgeth\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Nethermind', repo: 'NethermindEth/nethermind', regex: /\bnethermind\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Besu', repo: 'besu-eth/besu', regex: /\bbesu\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Reth', repo: 'paradigmxyz/reth', regex: /\breth\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Erigon', repo: 'erigontech/erigon', regex: /\berigon\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Lighthouse', repo: 'sigp/lighthouse', regex: /\blighthouse\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Prysm', repo: 'OffchainLabs/prysm', regex: /\bprysm\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Teku', repo: 'Consensys/teku', regex: /\bteku\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Nimbus', repo: 'status-im/nimbus-eth2', regex: /\bnimbus\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
  { client: 'Lodestar', repo: 'ChainSafe/lodestar', regex: /\blodestar\b[^v\d\n]{0,16}(v?\d+\.\d+\.\d+)/i },
];

/**
 * Best-effort extraction of upstream EL/CL client version tags referenced
 * inside Rocket Pool Smartnode release notes.
 */
export function extractClientMentions(body: string): ClientVersionMention[] {
  if (!body) return [];
  const found: ClientVersionMention[] = [];
  const seen = new Set<string>();

  for (const spec of CLIENT_PATTERNS) {
    const match = spec.regex.exec(body);
    if (match && match[1]) {
      const key = `${spec.client}:${match[1]}`;
      if (!seen.has(key)) {
        seen.add(key);
        found.push({
          client: spec.client,
          repo: spec.repo,
          version: match[1],
        });
      }
    }
  }
  return found;
}
