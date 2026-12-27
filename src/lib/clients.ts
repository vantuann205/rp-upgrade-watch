export type ClientLayer = 'smartnode' | 'execution' | 'consensus';

export interface ClientRepo {
  id: string;
  label: string;
  shortLabel: string;
  layer: ClientLayer;
  repo: string;
  releasesUrl: string;
}

export const CLIENT_REPOS: readonly ClientRepo[] = [
  {
    id: 'smartnode',
    label: 'Rocket Pool Smartnode',
    shortLabel: 'Smartnode',
    layer: 'smartnode',
    repo: 'rocket-pool/smartnode',
    releasesUrl: 'https://github.com/rocket-pool/smartnode/releases',
  },
  {
    id: 'geth',
    label: 'Go Ethereum (Geth)',
    shortLabel: 'Geth',
    layer: 'execution',
    repo: 'ethereum/go-ethereum',
    releasesUrl: 'https://github.com/ethereum/go-ethereum/releases',
  },
  {
    id: 'nethermind',
    label: 'Nethermind',
    shortLabel: 'Nethermind',
    layer: 'execution',
    repo: 'NethermindEth/nethermind',
    releasesUrl: 'https://github.com/NethermindEth/nethermind/releases',
  },
  {
    id: 'besu',
    label: 'Hyperledger Besu',
    shortLabel: 'Besu',
    layer: 'execution',
    repo: 'besu-eth/besu',
    releasesUrl: 'https://github.com/besu-eth/besu/releases',
  },
  {
    id: 'reth',
    label: 'Reth',
    shortLabel: 'Reth',
    layer: 'execution',
    repo: 'paradigmxyz/reth',
    releasesUrl: 'https://github.com/paradigmxyz/reth/releases',
  },
  {
    id: 'erigon',
    label: 'Erigon',
    shortLabel: 'Erigon',
    layer: 'execution',
    repo: 'erigontech/erigon',
    releasesUrl: 'https://github.com/erigontech/erigon/releases',
  },
  {
    id: 'lighthouse',
    label: 'Lighthouse',
    shortLabel: 'Lighthouse',
    layer: 'consensus',
    repo: 'sigp/lighthouse',
    releasesUrl: 'https://github.com/sigp/lighthouse/releases',
  },
  {
    id: 'prysm',
    label: 'Prysm',
    shortLabel: 'Prysm',
    layer: 'consensus',
    repo: 'OffchainLabs/prysm',
    releasesUrl: 'https://github.com/OffchainLabs/prysm/releases',
  },
  {
    id: 'teku',
    label: 'Teku',
    shortLabel: 'Teku',
    layer: 'consensus',
    repo: 'Consensys/teku',
    releasesUrl: 'https://github.com/Consensys/teku/releases',
  },
  {
    id: 'nimbus',
    label: 'Nimbus ETH2',
    shortLabel: 'Nimbus',
    layer: 'consensus',
    repo: 'status-im/nimbus-eth2',
    releasesUrl: 'https://github.com/status-im/nimbus-eth2/releases',
  },
  {
    id: 'lodestar',
    label: 'Lodestar',
    shortLabel: 'Lodestar',
    layer: 'consensus',
    repo: 'ChainSafe/lodestar',
    releasesUrl: 'https://github.com/ChainSafe/lodestar/releases',
  },
] as const;

export const ALLOWED_REPOS = new Set<string>(CLIENT_REPOS.map((c) => c.repo));

export function getClientsByLayer(layer: ClientLayer): ClientRepo[] {
  return CLIENT_REPOS.filter((c) => c.layer === layer);
}

export function getClientByRepo(repo: string): ClientRepo | undefined {
  return CLIENT_REPOS.find((c) => c.repo === repo);
}

export const OFFICIAL_DOCS = {
  updates: 'https://docs.rocketpool.net/node-staking/updates',
  maintenance: 'https://docs.rocketpool.net/node-staking/maintenance/overview',
  security: 'https://docs.rocketpool.net/node-staking/securing-your-node',
  backup: 'https://docs.rocketpool.net/node-staking/maintenance/overview#backing-up-your-node',
} as const;
