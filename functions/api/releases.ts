import { ALLOWED_REPOS } from '../../src/lib/clients.ts';

interface PagesContext {
  request: Request;
  waitUntil(promise: Promise<unknown>): void;
}

interface GitHubReleaseApi {
  tag_name: string;
  name?: string | null;
  published_at?: string | null;
  prerelease?: boolean;
  draft?: boolean;
  html_url?: string;
  body?: string | null;
}

const CACHE_TTL_SECONDS = 600;

function jsonResponse(body: unknown, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': status === 200 ? `public, max-age=${CACHE_TTL_SECONDS}, s-maxage=900` : 'no-store',
      'x-content-type-options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const repo = url.searchParams.get('repo')?.trim() ?? '';

  if (!ALLOWED_REPOS.has(repo)) {
    return jsonResponse(
      {
        ok: false,
        error: 'Unsupported repository. Only Rocket Pool Smartnode and tracked EL/CL client repos are allowed.',
      },
      400,
    );
  }

  const cache = (caches as unknown as { default?: Cache }).default;
  const cacheKey = new Request(`${url.origin}/api/releases?repo=${encodeURIComponent(repo)}`, {
    method: 'GET',
  });

  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const upstreamUrl = `https://api.github.com/repos/${repo}/releases?per_page=30`;
  try {
    const res = await fetch(upstreamUrl, {
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'rp-upgrade-watch/0.1 (+https://rpwatch.esvn.tech)',
      },
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      return jsonResponse(
        {
          ok: false,
          repo,
          status: res.status,
          error:
            res.status === 403 || res.status === 429
              ? 'GitHub API rate limit reached; use bundled snapshot fallback.'
              : `GitHub API returned HTTP ${res.status}.`,
        },
        res.status === 403 || res.status === 429 ? 429 : 502,
      );
    }

    const raw = (await res.json()) as GitHubReleaseApi[];
    const releases = raw
      .filter((r) => !r.draft && typeof r.tag_name === 'string')
      .map((r) => ({
        tag: r.tag_name,
        name: r.name || r.tag_name,
        publishedAt: r.published_at ?? '',
        prerelease: Boolean(r.prerelease),
        url: r.html_url || `https://github.com/${repo}/releases`,
        body: (r.body ?? '').slice(0, 4000),
      }));

    const response = jsonResponse(
      {
        ok: true,
        repo,
        source: 'live',
        fetchedAt: new Date().toISOString(),
        releases,
      },
      200,
    );

    if (cache) {
      context.waitUntil(cache.put(cacheKey, response.clone()));
    }
    return response;
  } catch {
    return jsonResponse(
      {
        ok: false,
        repo,
        error: 'Upstream GitHub request timed out or failed.',
      },
      504,
    );
  }
}
