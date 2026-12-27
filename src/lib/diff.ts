export interface ReleaseItem {
  tag: string;
  name: string;
  publishedAt: string;
  prerelease: boolean;
  url: string;
  body: string;
}

export type FlagKind =
  | 'security'
  | 'breaking'
  | 'required'
  | 'deprecated'
  | 'hardfork'
  | 'mev'
  | 'database';

export interface ReleaseFlag {
  kind: FlagKind;
  label: string;
  severity: 'high' | 'medium' | 'info';
  excerpt: string;
}

export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
}

const FLAG_RULES: ReadonlyArray<{
  kind: FlagKind;
  label: string;
  severity: 'high' | 'medium' | 'info';
  pattern: RegExp;
  negate?: RegExp;
}> = [
  {
    kind: 'security',
    label: 'Security',
    severity: 'high',
    pattern: /\b(security|vulnerability|vulnerabilities|cve-\d{4}-\d+|advisory|dos|exploit|patch)\b/i,
  },
  {
    kind: 'breaking',
    label: 'Breaking',
    severity: 'high',
    pattern: /\b(breaking(?:\s+change)?s?|incompatible|removed?\s+(?:flag|api|option|support)|must\s+migrate)\b/i,
    negate: /\b(?:no|none|zero|without)\s+(?:known\s+)?breaking(?:\s+change)?s?\b|\bnon-breaking\b|\bnot\s+(?:a\s+)?breaking\b/i,
  },
  {
    kind: 'required',
    label: 'Required',
    severity: 'medium',
    pattern: /\b(mandatory|required\s+update|urgent|critical|upgrade\s+immediately|recommended\s+for\s+all)\b/i,
  },
  {
    kind: 'hardfork',
    label: 'Hard Fork',
    severity: 'medium',
    pattern: /\b(hard\s*fork|pectra|fusaka|glamsterdam|dencun|electra|fulu|mainnet\s+fork|fork\s+epoch|saturn)\b/i,
  },
  {
    kind: 'deprecated',
    label: 'Deprecated',
    severity: 'medium',
    pattern: /\b(deprecat(?:ed|ing|ion)|sunset|end[- ]of[- ]life)\b/i,
  },
  {
    kind: 'database',
    label: 'Database',
    severity: 'info',
    pattern: /\b(database|schema|migration|resync|prune|pruning|pebble|pathdb|state\s+scheme)\b/i,
  },
  {
    kind: 'mev',
    label: 'MEV / API',
    severity: 'info',
    pattern: /\b(mev-boost|builder\s+api|beacon\s+api|engine\s+api|gas\s+limit|blob)\b/i,
  },
];

export function parseSemver(tag: string): ParsedVersion | null {
  const cleaned = tag.trim().replace(/^[vV]/, '').split('+')[0] ?? '';
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?$/.exec(cleaned);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: match[3] !== undefined ? Number(match[3]) : 0,
    prerelease: match[4] ?? null,
  };
}

export function compareVersions(a: string, b: string): number | null {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return null;
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  if (pa.prerelease === pb.prerelease) return 0;
  if (pa.prerelease === null) return 1;
  if (pb.prerelease === null) return -1;
  return pa.prerelease.localeCompare(pb.prerelease);
}

export function isNonStableTag(release: ReleaseItem): boolean {
  if (release.prerelease) return true;
  return /(?:nightly|alpha|beta|-rc\.?|-dev\b)/i.test(release.tag);
}

export function filterReleases(
  releases: readonly ReleaseItem[],
  includePrerelease: boolean,
): ReleaseItem[] {
  const list = includePrerelease
    ? [...releases]
    : releases.filter((r) => !isNonStableTag(r));
  return list.sort((a, b) => {
    const cmp = compareVersions(b.tag, a.tag);
    if (cmp !== null && cmp !== 0) return cmp;
    return (b.publishedAt || '').localeCompare(a.publishedAt || '');
  });
}

/**
 * Returns releases strictly newer than `fromTag` and up to (including) `toTag`.
 * Falls back to publish-date / array order if tags are non-semver (e.g. `nightly`).
 */
export function getReleasesBetween(
  releases: readonly ReleaseItem[],
  fromTag: string,
  toTag: string,
): ReleaseItem[] {
  if (!toTag || fromTag === toTag) return [];

  const canSemver = parseSemver(fromTag) !== null && parseSemver(toTag) !== null;
  if (canSemver) {
    const low = compareVersions(fromTag, toTag);
    if (low === null || low > 0) return [];
    return releases
      .filter((r) => {
        const gtFrom = compareVersions(r.tag, fromTag);
        const lteTo = compareVersions(r.tag, toTag);
        return gtFrom !== null && lteTo !== null && gtFrom > 0 && lteTo <= 0;
      })
      .sort((a, b) => {
        const cmp = compareVersions(b.tag, a.tag);
        if (cmp !== null && cmp !== 0) return cmp;
        return (b.publishedAt || '').localeCompare(a.publishedAt || '');
      });
  }

  const ordered = [...releases].sort((a, b) =>
    (b.publishedAt || '').localeCompare(a.publishedAt || ''),
  );
  const toIdx = ordered.findIndex((r) => r.tag === toTag);
  const fromIdx = ordered.findIndex((r) => r.tag === fromTag);
  if (toIdx === -1) return [];
  if (fromIdx === -1 || fromIdx < toIdx) return [ordered[toIdx]!];
  return ordered.slice(toIdx, fromIdx);
}

function cleanSnippet(line: string): string {
  const cleaned = line
    .replace(/^[\s>*#-]+/, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/\*\*|__/g, '')
    .replace(/`+/g, '')
    .replace(/:[a-z0-9_+-]+:/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 165) return cleaned;
  const cut = cleaned.slice(0, 165);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 90 ? cut.slice(0, lastSpace) : cut).trim()}...`;
}

export function scanReleaseFlags(body: string): ReleaseFlag[] {
  if (!body) return [];
  const lines = body
    .split(/\r?\n/)
    .map((ln) => ln.trim())
    .filter((ln) => ln.length > 0 && !ln.startsWith('![') && !ln.startsWith('<!--'));

  // Prefer substantive content lines over bare markdown headings (e.g. "### Engine API").
  const contentLines = lines.filter((ln) => !/^#{1,6}\s+/.test(ln));
  const pool = contentLines.length > 0 ? [...contentLines, ...lines] : lines;

  const found: ReleaseFlag[] = [];
  for (const rule of FLAG_RULES) {
    const matchedLine = pool.find(
      (ln) => rule.pattern.test(ln) && !(rule.negate && rule.negate.test(ln)),
    );
    if (matchedLine) {
      found.push({
        kind: rule.kind,
        label: rule.label,
        severity: rule.severity,
        excerpt: cleanSnippet(matchedLine),
      });
    }
  }
  return found;
}

export function matchesReleaseFilter(
  release: { tag: string; name: string; flags: readonly ReleaseFlag[] },
  rawBody: string,
  filter: string,
  query: string,
): boolean {
  const f = filter.trim().toLowerCase();
  if (f === 'high') {
    if (!release.flags.some((fl) => fl.severity === 'high')) return false;
  } else if (f && f !== 'all') {
    if (!release.flags.some((fl) => fl.kind === f)) return false;
  }

  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (release.tag.toLowerCase().includes(q)) return true;
  if (release.name.toLowerCase().includes(q)) return true;
  if (release.flags.some((fl) => fl.label.toLowerCase().includes(q) || fl.excerpt.toLowerCase().includes(q))) {
    return true;
  }
  return rawBody.toLowerCase().includes(q);
}

export interface StackDiffEntry {
  repo: string;
  label: string;
  layer: string;
  fromTag: string;
  toTag: string;
  releases: Array<{
    tag: string;
    name: string;
    publishedAt: string;
    url: string;
    flags: ReleaseFlag[];
  }>;
}

export interface ReportPayload {
  generatedAt: string;
  dataSource: string;
  entries: StackDiffEntry[];
}

export function buildJsonReport(payload: ReportPayload): string {
  return JSON.stringify(
    {
      tool: 'RP Upgrade Watch',
      readOnly: true,
      disclaimer:
        'Aggregated from public GitHub Releases only. Does not execute rocketpool CLI commands or inspect live nodes.',
      officialDocs: {
        updates: 'https://docs.rocketpool.net/node-staking/updates',
        maintenance: 'https://docs.rocketpool.net/node-staking/maintenance/overview',
        security: 'https://docs.rocketpool.net/node-staking/securing-your-node',
      },
      ...payload,
    },
    null,
    2,
  );
}

export function buildMarkdownReport(payload: ReportPayload): string {
  const lines: string[] = [
    '# RP Upgrade Watch — Upgrade Prep Log',
    '',
    `- **Generated:** \`${payload.generatedAt}\``,
    `- **Data source:** ${payload.dataSource}`,
    '- **Mode:** Read-only public GitHub release summary (verify every command against official Rocket Pool docs).',
    '',
    '## Stack Version Range',
    '',
    '| Component | Current | Target | Skipped Releases | High-Priority Flags |',
    '| --- | --- | --- | ---: | ---: |',
  ];

  for (const entry of payload.entries) {
    const highCount = entry.releases.reduce(
      (sum, r) => sum + r.flags.filter((f) => f.severity === 'high').length,
      0,
    );
    lines.push(
      `| ${entry.label} | \`${entry.fromTag || '—'}\` | \`${entry.toTag || '—'}\` | ${entry.releases.length} | ${highCount} |`,
    );
  }

  lines.push('', '## Releases to Review', '');
  for (const entry of payload.entries) {
    lines.push(`### ${entry.label} (\`${entry.repo}\`)`, '');
    if (entry.releases.length === 0) {
      lines.push('_Up to date for the selected range._', '');
      continue;
    }
    for (const rel of entry.releases) {
      const date = rel.publishedAt ? rel.publishedAt.slice(0, 10) : 'unknown date';
      const flagText =
        rel.flags.length > 0
          ? ` — Flags: ${rel.flags.map((f) => f.label).join(', ')}`
          : '';
      lines.push(`- **[${rel.tag}](${rel.url})** (${date})${flagText}`);
      for (const flag of rel.flags) {
        lines.push(`  - \`${flag.label.toUpperCase()}\`: ${flag.excerpt}`);
      }
    }
    lines.push('');
  }

  lines.push(
    '## Manual Operator Checklist',
    '',
    '_Note: RP Upgrade Watch runs in the browser and cannot execute commands on your node._',
    '',
    '- [ ] Review all flagged upstream release notes above before updating.',
    '- [ ] Check disk headroom, RAM, and backups ([Maintenance Overview](https://docs.rocketpool.net/node-staking/maintenance/overview)).',
    '- [ ] Record current version with `rocketpool service version`.',
    '- [ ] Follow official update steps and `rocketpool update` ([Checking for Updates](https://docs.rocketpool.net/node-staking/updates)).',
    '- [ ] Confirm updated versions with `rocketpool service version` and monitor node health.',
    '',
  );

  return lines.join('\n');
}
