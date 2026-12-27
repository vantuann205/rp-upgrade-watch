import { CLIENT_REPOS, getClientByRepo } from '../lib/clients.ts';
import {
  buildJsonReport,
  buildMarkdownReport,
  filterReleases,
  getReleasesBetween,
  matchesReleaseFilter,
  scanReleaseFlags,
  type ReleaseItem,
  type ReportPayload,
  type StackDiffEntry,
} from '../lib/diff.ts';
import { COPY, type Locale } from '../lib/i18n.ts';
import { extractClientMentions } from '../lib/smartnode-parser.ts';
import { parseStackQuery, serializeStackQuery } from '../lib/url-state.ts';
import { loadWatchlist, saveWatchlist, type SavedStack } from '../lib/watchlist.ts';

interface SnapshotBundle {
  generatedAt: string;
  repos: Record<string, ReleaseItem[]>;
}

const LOCALE_KEY = 'rp-upgrade-watch.locale.v1';
const THEME_KEY = 'rp-upgrade-watch.theme.v1';

const snapshotEl = document.getElementById('initial-snapshot');
const initialSnapshot: SnapshotBundle = snapshotEl
  ? (JSON.parse(snapshotEl.textContent || '{}') as SnapshotBundle)
  : { generatedAt: new Date().toISOString(), repos: {} };

const queryState = parseStackQuery(window.location.search);

let locale: Locale = (() => {
  try {
    return window.localStorage.getItem(LOCALE_KEY) === 'vi' ? 'vi' : 'en';
  } catch {
    return 'en';
  }
})();

let repoData: Record<string, ReleaseItem[]> = structuredClone(initialSnapshot.repos);
let liveRepos = new Set<string>();
let dataTimestamp = initialSnapshot.generatedAt;
let includePrerelease = Boolean(queryState.includePre);
let activeFilter = queryState.filter ?? 'all';
let searchQuery = queryState.query ?? '';
let viewMode: 'list' | 'compact' = queryState.view ?? 'list';
let watchlist: SavedStack[] = loadWatchlist();

const elSnFrom = document.getElementById('sn-from') as HTMLSelectElement;
const elSnTo = document.getElementById('sn-to') as HTMLSelectElement;
const elElClient = document.getElementById('el-client') as HTMLSelectElement;
const elElFrom = document.getElementById('el-from') as HTMLSelectElement;
const elElTo = document.getElementById('el-to') as HTMLSelectElement;
const elClClient = document.getElementById('cl-client') as HTMLSelectElement;
const elClFrom = document.getElementById('cl-from') as HTMLSelectElement;
const elClTo = document.getElementById('cl-to') as HTMLSelectElement;
const elIncludePre = document.getElementById('include-pre') as HTMLInputElement;
const elRefreshBtn = document.getElementById('refresh-btn') as HTMLButtonElement;
const elSaveBtn = document.getElementById('save-btn') as HTMLButtonElement;
const elShareBtn = document.getElementById('share-btn') as HTMLButtonElement;
const elShareToast = document.getElementById('share-toast') as HTMLElement;
const elThemeToggle = document.getElementById('theme-toggle') as HTMLButtonElement;
const elSearchInput = document.getElementById('search-input') as HTMLInputElement;
const elSourceBadge = document.getElementById('source-badge') as HTMLElement;
const elDiffFeed = document.getElementById('diff-feed') as HTMLElement;
const elWatchlistRoot = document.getElementById('watchlist-root') as HTMLElement;
const elWatchlistToast = document.getElementById('watchlist-toast') as HTMLElement;
const elExportToast = document.getElementById('export-toast') as HTMLElement;
const elKpiReleases = document.getElementById('kpi-releases') as HTMLElement;
const elKpiHigh = document.getElementById('kpi-high') as HTMLElement;
const elKpiBehind = document.getElementById('kpi-behind') as HTMLElement;
const elKpiUpdated = document.getElementById('kpi-updated') as HTMLElement;
const elCopyMdBtn = document.getElementById('copy-md-btn') as HTMLButtonElement;
const elDlMdBtn = document.getElementById('dl-md-btn') as HTMLButtonElement;
const elDlJsonBtn = document.getElementById('dl-json-btn') as HTMLButtonElement;

function t() {
  return COPY[locale];
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  try {
    window.localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  } catch {
    // Ignore storage errors.
  }
}

function sourceState(): 'live' | 'snapshot' | 'mixed' {
  const active = ['rocket-pool/smartnode', elElClient.value, elClClient.value];
  const liveCount = active.filter((r) => liveRepos.has(r)).length;
  if (liveCount === active.length) return 'live';
  if (liveCount === 0) return 'snapshot';
  return 'mixed';
}

function syncUrl() {
  const qs = serializeStackQuery({
    elRepo: elElClient.value,
    clRepo: elClClient.value,
    snFrom: elSnFrom.value,
    snTo: elSnTo.value,
    elFrom: elElFrom.value,
    elTo: elElTo.value,
    clFrom: elClFrom.value,
    clTo: elClTo.value,
    includePre: includePrerelease,
    query: searchQuery,
    filter: activeFilter,
    view: viewMode,
  });
  window.history.replaceState(null, '', `${window.location.pathname}${qs}`);
}

function applyLocale() {
  document.documentElement.lang = locale;
  const dict = t();
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n as keyof typeof dict | undefined;
    if (key && dict[key]) {
      node.textContent = dict[key];
    }
  });
  elSearchInput.placeholder = dict.searchPlaceholder;
  elThemeToggle.setAttribute('aria-label', dict.themeToggleLabel);
  document.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.lang === locale ? 'true' : 'false');
  });
  updateSourceBadge();
  renderAll();
}

function updateSourceBadge() {
  const state = sourceState();
  const dict = t();
  elSourceBadge.dataset.state = state;
  elSourceBadge.textContent =
    state === 'live'
      ? dict.sourceLive
      : state === 'mixed'
        ? dict.sourceMixed
        : dict.sourceSnapshot;
}

function populateVersionSelects(
  repo: string,
  fromSelect: HTMLSelectElement,
  toSelect: HTMLSelectElement,
  preferredFrom?: string,
  preferredTo?: string,
) {
  const releases = filterReleases(repoData[repo] ?? [], includePrerelease);

  fromSelect.textContent = '';
  toSelect.textContent = '';

  for (const r of releases) {
    const optFrom = document.createElement('option');
    optFrom.value = r.tag;
    optFrom.textContent = r.tag;
    fromSelect.appendChild(optFrom);

    const optTo = document.createElement('option');
    optTo.value = r.tag;
    optTo.textContent = r.tag;
    toSelect.appendChild(optTo);
  }

  if (releases.length === 0) return;

  if (preferredTo && releases.some((r) => r.tag === preferredTo)) {
    toSelect.value = preferredTo;
  } else {
    toSelect.value = releases[0]!.tag;
  }

  if (preferredFrom && releases.some((r) => r.tag === preferredFrom)) {
    fromSelect.value = preferredFrom;
  } else {
    const defaultIdx = Math.min(2, releases.length - 1);
    fromSelect.value = releases[defaultIdx]!.tag;
  }
}

function buildCurrentPayload(): ReportPayload {
  const selections = [
    { repo: 'rocket-pool/smartnode', from: elSnFrom.value, to: elSnTo.value },
    { repo: elElClient.value, from: elElFrom.value, to: elElTo.value },
    { repo: elClClient.value, from: elClFrom.value, to: elClTo.value },
  ];

  const entries: StackDiffEntry[] = selections.map((sel) => {
    const meta = getClientByRepo(sel.repo);
    const list = filterReleases(repoData[sel.repo] ?? [], includePrerelease);
    const skipped = getReleasesBetween(list, sel.from, sel.to);
    return {
      repo: sel.repo,
      label: meta?.label ?? sel.repo,
      layer: meta?.layer ?? 'unknown',
      fromTag: sel.from,
      toTag: sel.to,
      releases: skipped.map((r) => ({
        tag: r.tag,
        name: r.name,
        publishedAt: r.publishedAt,
        url: r.url,
        flags: scanReleaseFlags(r.body),
      })),
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    dataSource: elSourceBadge.textContent || t().sourceSnapshot,
    entries,
  };
}

function renderDiffFeed(payload: ReportPayload) {
  const dict = t();
  elDiffFeed.textContent = '';
  elDiffFeed.classList.toggle('diff-compact', viewMode === 'compact');

  let totalReleases = 0;
  let totalHigh = 0;
  let behindCount = 0;

  for (const entry of payload.entries) {
    totalReleases += entry.releases.length;
    if (entry.releases.length > 0) behindCount += 1;
    for (const r of entry.releases) {
      totalHigh += r.flags.filter((f) => f.severity === 'high').length;
    }

    const block = document.createElement('div');
    block.className = 'component-block';

    const head = document.createElement('div');
    head.className = 'component-head';

    const h3 = document.createElement('h3');
    h3.textContent = entry.label;
    const range = document.createElement('span');
    range.className = 'component-range';
    range.textContent = `${entry.fromTag || '—'} -> ${entry.toTag || '—'} (${entry.releases.length})`;
    head.append(h3, range);
    block.appendChild(head);

    if (entry.releases.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = dict.upToDate;
      block.appendChild(empty);
      elDiffFeed.appendChild(block);
      continue;
    }

    const rawMap = new Map((repoData[entry.repo] ?? []).map((r) => [r.tag, r.body]));
    const visible = entry.releases.filter((r) =>
      matchesReleaseFilter(r, rawMap.get(r.tag) ?? '', activeFilter, searchQuery),
    );

    if (visible.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = dict.noMatches;
      block.appendChild(empty);
      elDiffFeed.appendChild(block);
      continue;
    }

    const listEl = document.createElement('div');
    listEl.className = 'release-list';

    for (const rel of visible) {
      const rawBody = rawMap.get(rel.tag) || '';
      const card = document.createElement('article');
      card.className = 'release-item';

      const top = document.createElement('div');
      top.className = 'release-top';

      const tagLink = document.createElement('a');
      tagLink.className = 'release-tag';
      tagLink.href = rel.url;
      tagLink.target = '_blank';
      tagLink.rel = 'noopener noreferrer';
      tagLink.textContent = rel.tag;

      const meta = document.createElement('div');
      meta.className = 'release-meta';
      const dateSpan = document.createElement('span');
      dateSpan.textContent = rel.publishedAt ? rel.publishedAt.slice(0, 10) : '—';
      const outLink = document.createElement('a');
      outLink.href = rel.url;
      outLink.target = '_blank';
      outLink.rel = 'noopener noreferrer';
      outLink.textContent = dict.viewRelease;
      meta.append(dateSpan, outLink);
      top.append(tagLink, meta);
      card.appendChild(top);

      const badgeRow = document.createElement('div');
      badgeRow.className = 'badge-row';
      if (rel.flags.length === 0) {
        const clear = document.createElement('span');
        clear.className = 'badge';
        clear.dataset.severity = 'clear';
        clear.textContent = dict.noFlags;
        badgeRow.appendChild(clear);
      } else {
        for (const f of rel.flags) {
          const b = document.createElement('span');
          b.className = 'badge';
          b.dataset.severity = f.severity;
          b.textContent = f.label;
          badgeRow.appendChild(b);
        }
      }
      card.appendChild(badgeRow);

      if (rel.flags.length > 0) {
        const ul = document.createElement('ul');
        ul.className = 'flag-list';
        for (const f of rel.flags) {
          const li = document.createElement('li');
          const strong = document.createElement('strong');
          strong.textContent = `${f.label.toUpperCase()}: `;
          li.append(strong, document.createTextNode(f.excerpt));
          ul.appendChild(li);
        }
        card.appendChild(ul);
      }

      if (entry.repo === 'rocket-pool/smartnode') {
        const mentions = extractClientMentions(rawBody);
        if (mentions.length > 0) {
          const mBox = document.createElement('div');
          mBox.className = 'client-mentions';
          mBox.textContent = `${dict.mentionsLabel} ${mentions.map((m) => `${m.client} ${m.version}`).join(' · ')}`;
          card.appendChild(mBox);
        }
      }

      if (rawBody.trim().length > 0) {
        const details = document.createElement('details');
        details.className = 'release-details';
        const summary = document.createElement('summary');
        summary.textContent = dict.rawNotes;
        const pre = document.createElement('pre');
        pre.textContent = rawBody.slice(0, 1200) + (rawBody.length > 1200 ? '\n...' : '');
        details.append(summary, pre);
        card.appendChild(details);
      }

      listEl.appendChild(card);
    }

    block.appendChild(listEl);
    elDiffFeed.appendChild(block);
  }

  elKpiReleases.textContent = String(totalReleases);
  elKpiHigh.textContent = String(totalHigh);
  elKpiHigh.classList.toggle('has-alert', totalHigh > 0);
  elKpiBehind.textContent = `${behindCount} / 3`;
  elKpiUpdated.textContent = dataTimestamp.slice(0, 16).replace('T', ' ') + 'Z';
}

function renderWatchlist() {
  const dict = t();
  elWatchlistRoot.textContent = '';

  if (watchlist.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = dict.watchlistEmpty;
    elWatchlistRoot.appendChild(empty);
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'watchlist-items';

  for (const item of watchlist) {
    const box = document.createElement('div');
    box.className = 'watch-item';

    const top = document.createElement('div');
    top.className = 'watch-top';

    const lbl = document.createElement('span');
    lbl.className = 'watch-label';
    lbl.textContent = item.label;

    const pairs: Array<[string, string]> = [
      [item.smartnodeRepo, item.smartnodeVersion],
      [item.elRepo, item.elVersion],
      [item.clRepo, item.clVersion],
    ];
    let behindTotal = 0;
    for (const [repo, ver] of pairs) {
      const list = filterReleases(repoData[repo] ?? [], includePrerelease);
      if (list.length > 0) {
        behindTotal += getReleasesBetween(list, ver, list[0]!.tag).length;
      }
    }

    const status = document.createElement('span');
    status.className = 'badge';
    status.dataset.severity = behindTotal > 0 ? 'medium' : 'clear';
    status.textContent = behindTotal > 0 ? `${behindTotal} ${dict.watchlistAhead}` : dict.watchlistCurrent;
    top.append(lbl, status);

    const meta = document.createElement('div');
    meta.className = 'watch-meta';
    const elShort = getClientByRepo(item.elRepo)?.shortLabel ?? item.elRepo;
    const clShort = getClientByRepo(item.clRepo)?.shortLabel ?? item.clRepo;
    meta.textContent = `SN ${item.smartnodeVersion} · ${elShort} ${item.elVersion} · ${clShort} ${item.clVersion}`;

    const actions = document.createElement('div');
    actions.className = 'watch-actions';

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'btn btn-sm';
    loadBtn.textContent = dict.watchlistLoad;
    loadBtn.addEventListener('click', () => {
      elElClient.value = item.elRepo;
      elClClient.value = item.clRepo;
      populateVersionSelects('rocket-pool/smartnode', elSnFrom, elSnTo, item.smartnodeVersion);
      populateVersionSelects(elElClient.value, elElFrom, elElTo, item.elVersion);
      populateVersionSelects(elClClient.value, elClFrom, elClTo, item.clVersion);
      renderAll();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-sm';
    delBtn.textContent = dict.watchlistDelete;
    delBtn.addEventListener('click', () => {
      watchlist = watchlist.filter((w) => w.id !== item.id);
      saveWatchlist(watchlist);
      renderWatchlist();
    });

    actions.append(loadBtn, delBtn);
    box.append(top, meta, actions);
    wrap.appendChild(box);
  }

  elWatchlistRoot.appendChild(wrap);
}

function renderAll() {
  const payload = buildCurrentPayload();
  renderDiffFeed(payload);
  renderWatchlist();
  syncUrl();
}

function flashToast(el: HTMLElement, msg: string) {
  el.textContent = msg;
  window.setTimeout(() => {
    if (el.textContent === msg) el.textContent = '';
  }, 2600);
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function refreshActiveRepos() {
  elRefreshBtn.disabled = true;
  elRefreshBtn.textContent = t().refreshing;
  const activeRepos = ['rocket-pool/smartnode', elElClient.value, elClClient.value];
  let latestTime = dataTimestamp;

  await Promise.all(
    activeRepos.map(async (repo) => {
      try {
        const direct = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=30`, {
          headers: { accept: 'application/vnd.github+json' },
        });
        if (direct.ok) {
          const raw = (await direct.json()) as Array<{
            tag_name?: string;
            name?: string | null;
            published_at?: string | null;
            prerelease?: boolean;
            draft?: boolean;
            html_url?: string;
            body?: string | null;
          }>;
          const parsed: ReleaseItem[] = raw
            .filter((r) => !r.draft && typeof r.tag_name === 'string')
            .map((r) => ({
              tag: r.tag_name!,
              name: r.name || r.tag_name!,
              publishedAt: r.published_at ?? '',
              prerelease: Boolean(r.prerelease),
              url: r.html_url || `https://github.com/${repo}/releases`,
              body: (r.body ?? '').slice(0, 4000),
            }));
          if (parsed.length > 0) {
            repoData[repo] = parsed;
            liveRepos.add(repo);
            latestTime = new Date().toISOString();
            return;
          }
        }
      } catch {
        // Fall through to edge-cached proxy endpoint.
      }

      try {
        const res = await fetch(`/api/releases?repo=${encodeURIComponent(repo)}`);
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          releases?: ReleaseItem[];
          fetchedAt?: string;
        };
        if (json.ok && Array.isArray(json.releases) && json.releases.length > 0) {
          repoData[repo] = json.releases;
          liveRepos.add(repo);
          if (json.fetchedAt) latestTime = json.fetchedAt;
        }
      } catch {
        // Keep bundled snapshot silently if both browser and edge fetches fail.
      }
    }),
  );

  dataTimestamp = latestTime;
  populateVersionSelects('rocket-pool/smartnode', elSnFrom, elSnTo, elSnFrom.value, elSnTo.value);
  populateVersionSelects(elElClient.value, elElFrom, elElTo, elElFrom.value, elElTo.value);
  populateVersionSelects(elClClient.value, elClFrom, elClTo, elClFrom.value, elClTo.value);
  updateSourceBadge();
  renderAll();
  elRefreshBtn.disabled = false;
  elRefreshBtn.textContent = t().refreshBtn;
}

// Event bindings
elThemeToggle.addEventListener('click', toggleTheme);

document.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.lang === 'vi' ? 'vi' : 'en';
    locale = next;
    try {
      window.localStorage.setItem(LOCALE_KEY, next);
    } catch {
      // Ignore storage errors.
    }
    applyLocale();
  });
});

document.querySelectorAll<HTMLButtonElement>('.pill-btn').forEach((btn) => {
  btn.setAttribute('aria-pressed', btn.dataset.filter === activeFilter ? 'true' : 'false');
  btn.addEventListener('click', () => {
    activeFilter = btn.dataset.filter ?? 'all';
    document.querySelectorAll<HTMLButtonElement>('.pill-btn').forEach((p) => {
      p.setAttribute('aria-pressed', p.dataset.filter === activeFilter ? 'true' : 'false');
    });
    renderAll();
  });
});

document.querySelectorAll<HTMLButtonElement>('.view-btn').forEach((btn) => {
  btn.setAttribute('aria-pressed', btn.dataset.view === viewMode ? 'true' : 'false');
  btn.addEventListener('click', () => {
    viewMode = btn.dataset.view === 'compact' ? 'compact' : 'list';
    document.querySelectorAll<HTMLButtonElement>('.view-btn').forEach((v) => {
      v.setAttribute('aria-pressed', v.dataset.view === viewMode ? 'true' : 'false');
    });
    renderAll();
  });
});

elSearchInput.value = searchQuery;
elSearchInput.addEventListener('input', () => {
  searchQuery = elSearchInput.value;
  renderAll();
});
elSearchInput.addEventListener('search', () => {
  searchQuery = elSearchInput.value;
  renderAll();
});

document.querySelectorAll<HTMLButtonElement>('.cmd-copy').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const cmd = btn.dataset.cmd ?? '';
    if (!cmd) return;
    try {
      await navigator.clipboard.writeText(cmd);
      const original = btn.textContent;
      btn.textContent = t().copied;
      window.setTimeout(() => {
        btn.textContent = original || t().copyCmd;
      }, 1600);
    } catch {
      // Ignore clipboard permission errors.
    }
  });
});

elElClient.addEventListener('change', () => {
  populateVersionSelects(elElClient.value, elElFrom, elElTo);
  updateSourceBadge();
  renderAll();
});

elClClient.addEventListener('change', () => {
  populateVersionSelects(elClClient.value, elClFrom, elClTo);
  updateSourceBadge();
  renderAll();
});

[elSnFrom, elSnTo, elElFrom, elElTo, elClFrom, elClTo].forEach((sel) => {
  sel.addEventListener('change', renderAll);
});

elIncludePre.checked = includePrerelease;
elIncludePre.addEventListener('change', () => {
  includePrerelease = elIncludePre.checked;
  populateVersionSelects('rocket-pool/smartnode', elSnFrom, elSnTo);
  populateVersionSelects(elElClient.value, elElFrom, elElTo);
  populateVersionSelects(elClClient.value, elClFrom, elClTo);
  renderAll();
});

elRefreshBtn.addEventListener('click', () => {
  void refreshActiveRepos();
});

elShareBtn.addEventListener('click', async () => {
  syncUrl();
  try {
    await navigator.clipboard.writeText(window.location.href);
    flashToast(elShareToast, t().sharedToast);
  } catch {
    flashToast(elShareToast, window.location.href);
  }
});

elSaveBtn.addEventListener('click', () => {
  const elShort = getClientByRepo(elElClient.value)?.shortLabel ?? 'EL';
  const clShort = getClientByRepo(elClClient.value)?.shortLabel ?? 'CL';
  const entry: SavedStack = {
    id: `${Date.now()}`,
    label: `${elShort} + ${clShort}`,
    savedAt: new Date().toISOString(),
    smartnodeRepo: 'rocket-pool/smartnode',
    smartnodeVersion: elSnFrom.value,
    elRepo: elElClient.value,
    elVersion: elElFrom.value,
    clRepo: elClClient.value,
    clVersion: elClFrom.value,
  };
  watchlist = [entry, ...watchlist].slice(0, 12);
  saveWatchlist(watchlist);
  renderWatchlist();
  flashToast(elWatchlistToast, t().savedToast);
});

elCopyMdBtn.addEventListener('click', async () => {
  const md = buildMarkdownReport(buildCurrentPayload());
  try {
    await navigator.clipboard.writeText(md);
    flashToast(elExportToast, t().copied);
  } catch {
    downloadFile('rp-upgrade-log.md', md, 'text/markdown;charset=utf-8');
  }
});

elDlMdBtn.addEventListener('click', () => {
  const day = new Date().toISOString().slice(0, 10);
  downloadFile(`rp-upgrade-log-${day}.md`, buildMarkdownReport(buildCurrentPayload()), 'text/markdown;charset=utf-8');
});

elDlJsonBtn.addEventListener('click', () => {
  const day = new Date().toISOString().slice(0, 10);
  downloadFile(`rp-upgrade-log-${day}.json`, buildJsonReport(buildCurrentPayload()), 'application/json;charset=utf-8');
});

// Keyboard shortcuts: / to search, t to toggle theme, r to refresh
document.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement | null;
  const isTyping =
    target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
  if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') {
    e.preventDefault();
    elSearchInput.focus();
  } else if (e.key === 't') {
    toggleTheme();
  } else if (e.key === 'r') {
    void refreshActiveRepos();
  }
});

// Subtle scroll-entry animation
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.08 },
);
document.querySelectorAll('.reveal').forEach((node) => observer.observe(node));

// Boot with URL preset query parameters applied
if (queryState.elRepo) elElClient.value = queryState.elRepo;
if (queryState.clRepo) elClClient.value = queryState.clRepo;
populateVersionSelects('rocket-pool/smartnode', elSnFrom, elSnTo, queryState.snFrom, queryState.snTo);
populateVersionSelects(elElClient.value, elElFrom, elElTo, queryState.elFrom, queryState.elTo);
populateVersionSelects(elClClient.value, elClFrom, elClTo, queryState.clFrom, queryState.clTo);
applyLocale();

void CLIENT_REPOS.length;
