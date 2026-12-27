# RP Upgrade Watch

Open-source, read-only, bilingual (**EN / VI**) release-diff inspector for **Rocket Pool Smartnode** and Ethereum **Execution + Consensus** clients.

- **Live app:** https://rpwatch.esvn.tech
- **Source code license:** MIT ([`LICENSE`](./LICENSE))
- **Documentation license:** CC BY 4.0 ([`LICENSE-DOCS`](./LICENSE-DOCS))

## Features

1. **Bento Workspace & Light/Dark Theme:** Warm terrazzo-inspired editorial layout (Space Grotesk + IBM Plex Mono, hairline tiles, light & dark modes) with zero UI framework overhead.
2. **Stack Release Diff:** Compare current and target versions for `rocket-pool/smartnode` plus 5 EL (`Geth`, `Nethermind`, `Besu`, `Reth`, `Erigon`) and 5 CL (`Lighthouse`, `Prysm`, `Teku`, `Nimbus`, `Lodestar`) clients across the latest 30 releases per repository.
3. **Search, Flag Filters & View Modes:** Filter skipped releases by `All`, `High`, `Security`, `Breaking`, `Required`, `Hard Fork`, `Deprecated`, `Database`, or `MEV / API`; search tags/bodies; switch between `List` and `Compact` layouts.
4. **Smartnode Client Cross-Linking:** Best-effort detection of EL/CL client version mentions inside `rocket-pool/smartnode` release notes.
5. **Shareable URL Presets:** Stack selection, filter, search query, and density sync cleanly to query parameters (`?el=...&cl=...&snFrom=...&snTo=...`) with a one-click `Copy link` button.
6. **Negation-Aware Flag Scanning:** Extracts risk excerpts from upstream GitHub release bodies while ignoring negated phrases such as `"no breaking changes"`.
7. **Live Fetch + Cached Proxy + Snapshot Fallback:** Calls GitHub Releases API directly from the operator's browser first, falls back to the allowlisted Cloudflare Pages Function (`/api/releases`), then to `src/data/snapshot.json`.
8. **Local Watchlist & Upgrade Log Export:** Save stack snapshots in browser `localStorage`, copy official CLI commands (`rocketpool service version`, `rocketpool update`), and export dated Markdown or JSON upgrade logs.
9. **Keyboard Shortcuts:** `/` focuses search, `t` toggles light/dark theme, and `r` refreshes release data.
10. **EN / VI Bilingual UI:** Full English and Vietnamese switching persisted in `localStorage`.

## What it does NOT do

- It does **not** run `rocketpool` commands.
- It does **not** connect to wallets, private keys, or node RPC/Beacon APIs.
- It does **not** score live node health, audit config files, or validate backup archives.

## Local development & checks

Requires Node.js 22+.

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run check
npm run build
```

## Snapshot updates

`scripts/refresh-snapshot.mjs` updates `src/data/snapshot.json` for the 11 allowlisted repositories (latest 30 releases per repo). A scheduled GitHub Actions workflow (`.github/workflows/snapshot.yml`) keeps fallback metadata current automatically.

## Credits & References

- Design grammar loosely inspired by [astro-terrazzo](https://github.com/trivedi-vatsal/astro-terrazzo) (MIT) — implemented from scratch with vanilla CSS and zero UI framework.
- Official Rocket Pool docs: [Checking for Updates](https://docs.rocketpool.net/node-staking/updates), [Maintenance & Monitoring](https://docs.rocketpool.net/node-staking/maintenance/overview), [Securing Your Node](https://docs.rocketpool.net/node-staking/securing-your-node).

## Disclaimer

Not affiliated with Rocket Pool Pty Ltd. Always verify release notes and exact commands against official documentation before upgrading a node.
