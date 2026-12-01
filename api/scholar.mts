interface CacheEntry {
  expiresAt: number;
  status: number;
  body: unknown;
}

const apiCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, Promise<CacheEntry>>();
const CACHE_TTL_MS = 10 * 60 * 1000;

const SCHOLAR_UPSTREAM_BASES: Record<string, string> = {
  openalex: 'https://api.openalex.org/',
  crossref: 'https://api.crossref.org/',
  semanticscholar: 'https://api.semanticscholar.org/',
  orcid: 'https://pub.orcid.org/v3.0/',
  europepmc: 'https://www.ebi.ac.uk/europepmc/',
  pubmed: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/',
  doaj: 'https://doaj.org/api/',
  core: 'https://api.core.ac.uk/v3/',
  datacite: 'https://api.datacite.org/',
  openaire: 'https://api.openaire.eu/',
  worldbank: 'https://search.worldbank.org/api/v2/',
  whoiris: 'https://iris.who.int/server/api/',
  unpaywall: 'https://api.unpaywall.org/v2/'
};

function buildTargetUrl(
  repo: string,
  restPath: string,
  searchParams: URLSearchParams
): string | null {
  const baseUrl = SCHOLAR_UPSTREAM_BASES[repo];
  if (!baseUrl) return null;

  const cleanSubPath = restPath.replace(/^\/+/, '');
  const params = new URLSearchParams(searchParams.toString());

  if (repo === 'pubmed' && process.env.NCBI_API_KEY && !params.has('api_key')) {
    params.set('api_key', process.env.NCBI_API_KEY);
  }

  const qs = params.toString();
  return `${baseUrl}${cleanSubPath}${qs ? `?${qs}` : ''}`;
}

function buildHeaders(repo: string): Record<string, string> {
  if (repo === 'orcid') {
    return {
      Accept: 'application/json',
      'User-Agent': 'SPM-NIWAS-Gyankosh/1.0'
    };
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'SPM-NIWAS-Gyankosh/1.0 (mailto:gyankosh@spmniwas.gov.in)'
  };

  if (repo === 'core' && process.env.CORE_API_KEY) {
    headers.Authorization = `Bearer ${process.env.CORE_API_KEY}`;
  }

  return headers;
}

async function fetchUpstream(
  url: string,
  headers: Record<string, string>,
  retries: number,
  totalBudgetMs: number
): Promise<CacheEntry> {
  const now = Date.now();
  const cached = apiCache.get(url);
  if (cached && cached.expiresAt > now) {
    return cached;
  }

  const inflight = inflightRequests.get(url);
  if (inflight) {
    return inflight;
  }

  const deadline = now + totalBudgetMs;

  const task = (async (): Promise<CacheEntry> => {
    let lastStatus = 502;
    let lastBody: unknown = { upstreamError: true, results: [], data: [] };

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 300) {
        break;
      }
      const attemptTimeoutMs =
        attempt < retries ? Math.min(5500, remainingMs) : remainingMs;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), attemptTimeoutMs);
      try {
        const res = await fetch(url, {
          headers,
          signal: controller.signal,
          redirect: 'follow'
        });
        clearTimeout(timer);
        lastStatus = res.status;

        const text = await res.text();
        try {
          lastBody = JSON.parse(text);
        } catch {
          lastBody = { raw: text };
        }

        if (res.status === 429) {
          const isDailyBudgetExhausted =
            typeof lastBody === 'object' &&
            lastBody !== null &&
            String((lastBody as { message?: string }).message || '').includes('Insufficient budget');
          if (isDailyBudgetExhausted) {
            const entry: CacheEntry = {
              expiresAt: Date.now() + 60 * 1000,
              status: 200,
              body: { results: [], rateLimited: true }
            };
            apiCache.set(url, entry);
            return entry;
          }
          if (attempt < retries && deadline - Date.now() > 1500) {
            const retryAfter = Number(res.headers.get('retry-after') || 1);
            await new Promise((r) => setTimeout(r, Math.min(1000, Math.max(300, retryAfter * 600))));
            continue;
          }
          return {
            expiresAt: Date.now() + 30 * 1000,
            status: 200,
            body: { results: [], data: [], rateLimited: true }
          };
        }

        if (res.ok) {
          const entry: CacheEntry = {
            expiresAt: Date.now() + CACHE_TTL_MS,
            status: res.status,
            body: lastBody
          };
          apiCache.set(url, entry);
          return entry;
        }

        if (res.status >= 500 && attempt < retries && deadline - Date.now() > 1500) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          continue;
        }

        return {
          expiresAt: res.status === 404 ? Date.now() + 5 * 60 * 1000 : 0,
          status: 200,
          body: { upstreamError: true, httpStatus: res.status, results: [], data: [] }
        };
      } catch {
        clearTimeout(timer);
        if (attempt < retries && deadline - Date.now() > 1500) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        }
      }
    }

    return {
      expiresAt: 0,
      status: 200,
      body: { upstreamError: true, httpStatus: lastStatus, results: [], data: [] }
    };
  })();

  inflightRequests.set(url, task);
  try {
    return await task;
  } finally {
    inflightRequests.delete(url);
  }
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function extractScholarRoute(requestUrl: string): {
  repo: string;
  restPath: string;
  searchParams: URLSearchParams;
} {
  const parsed = new URL(requestUrl, 'https://localhost');
  const searchParams = new URLSearchParams(parsed.searchParams.toString());
  const forwardedSegments = searchParams.getAll('__scholar_path').filter(Boolean);
  searchParams.delete('__scholar_path');

  const rawJoined =
    forwardedSegments.length > 0
      ? forwardedSegments.map(safeDecode).join('/')
      : safeDecode(parsed.pathname.replace(/^\/api\/scholar\/?/, ''));

  const trimmed = rawJoined.replace(/^\/+/, '');
  const firstSlash = trimmed.indexOf('/');
  const repo = firstSlash === -1 ? trimmed : trimmed.slice(0, firstSlash);
  const restPath =
    firstSlash === -1
      ? ''
      : trimmed
          .slice(firstSlash + 1)
          .replace(/(https?:)\/(?!\/)/gi, '$1//');

  return {
    repo,
    restPath,
    searchParams
  };
}

export async function GET(request: Request): Promise<Response> {
  const { repo, restPath, searchParams } = extractScholarRoute(request.url);
  const targetUrl = buildTargetUrl(repo, restPath, searchParams);

  if (!targetUrl) {
    return new Response(
      JSON.stringify({
        upstreamError: true,
        error: `Unknown repository route: ${repo}`,
        results: [],
        data: []
      }),
      {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      }
    );
  }

  const headers = buildHeaders(repo);
  const retries = repo === 'unpaywall' ? 0 : 1;
  const totalBudgetMs = repo === 'unpaywall' ? 4500 : 8200;
  const result = await fetchUpstream(targetUrl, headers, retries, totalBudgetMs);

  const responseHeaders: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8'
  };
  const bodyObj =
    typeof result.body === 'object' && result.body !== null
      ? (result.body as Record<string, unknown>)
      : null;
  if (result.status === 200 && !bodyObj?.upstreamError && !bodyObj?.rateLimited) {
    responseHeaders['Cache-Control'] = 'public, s-maxage=300, stale-while-revalidate=600';
  }

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: responseHeaders
  });
}
