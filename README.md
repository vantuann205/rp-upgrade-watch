# RP Upgrade Watch

Open-source, read-only, bilingual (**EN / VI**) release-diff inspector for **Rocket Pool Smartnode** and Ethereum **Execution + Consensus** clients.

- **Live demo:** https://rpwatch.esvn.tech
- **Source code license:** MIT ([`LICENSE`](./LICENSE))
- **Documentation license:** CC BY 4.0 ([`LICENSE-DOCS`](./LICENSE-DOCS))

## What it does

When upgrading a Smartnode stack, operators normally have to inspect release notes across 3+ separate GitHub repositories. RP Upgrade Watch puts them into one read-only view:

1. **Stack Release Diff:** Pick your current and target versions for `rocket-pool/smartnode` plus your EL (`Geth`, `Nethermind`, `Besu`) and CL (`Lighthouse`, `Prysm`, `Teku`, `Nimbus`) clients to inspect every skipped release in between.
2. **Keyword Flagging:** Automatically highlights upstream lines mentioning `Security`, `Breaking`, `Required`, `Hard Fork`, `Deprecated`, `Database`, and `MEV / API`, with direct links back to GitHub.
3. **Edge-Cached Live Proxy + Snapshot Fallback:** Calls `/api/releases?repo=...` (Cloudflare Pages Function restricted strictly to the 8 tracked repositories, cached for 10 minutes) and gracefully falls back to a bundled snapshot if GitHub API rate-limits.
4. **Local Watchlist:** Save your node stack in browser `localStorage` to check for newer releases later (no accounts, no database, no telemetry).
5. **Markdown & JSON Upgrade Log Export:** Export a dated checklist log referencing official Rocket Pool commands (`rocketpool service version`, `rocketpool update`) and documentation.
6. **EN / VI Bilingual UI:** Switch seamlessly between English and Vietnamese.

## What it does NOT do

- It does **not** run `rocketpool` commands.
- It does **not** connect to wallets, private keys, or node RPC/Beacon APIs.
- It does **not** score live node health, audit config files, or validate backup archives.

## Local development

Requires Node.js 22+ (uses built-in `node --test`).

```bash
npm install
npm run dev
```

## Verification

```bash
npm test
npm run typecheck
npm run check
npm run build
```

## Refreshing the bundled snapshot

The bundled fallback snapshot at `src/data/snapshot.json` stores public release metadata from GitHub Releases API for the 8 allowlisted repositories. See [`docs/UPGRADE_CHECKLIST_VI.md`](./docs/UPGRADE_CHECKLIST_VI.md) for the bilingual operator reference.

## Official Rocket Pool documentation

- [Checking for Updates](https://docs.rocketpool.net/node-staking/updates)
- [Maintenance & Monitoring Overview](https://docs.rocketpool.net/node-staking/maintenance/overview)
- [Securing Your Node](https://docs.rocketpool.net/node-staking/securing-your-node)

## Disclaimer

Not affiliated with Rocket Pool Pty Ltd. Always review upstream release notes and official documentation before upgrading a node.
