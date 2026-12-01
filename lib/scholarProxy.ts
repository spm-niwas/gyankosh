export interface ProxyResult {
  status: number;
  body: unknown;
}

interface CacheEntry {
  expiresAt: number;
  status: number;
  body: unknown;
}

const apiCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, Promise<CacheEntry>>();
const CACHE_TTL_MS = 10 * 60 * 1000;

export const SCHOLAR_UPSTREAM_BASES: Record<string, string> = {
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

export function buildScholarTargetUrl(
  repo: string,
  restPath: string,
  searchParams: URLSearchParams,
  env: Record<string, string | undefined> = process.env
): string | null {
  const baseUrl = SCHOLAR_UPSTREAM_BASES[repo];
  if (!baseUrl) return null;

  const cleanSubPath = restPath.replace(/^\/+/, '');
  const params = new URLSearchParams(searchParams.toString());

  if (repo === 'pubmed' && env.NCBI_API_KEY && !params.has('api_key')) {
    params.set('api_key', env.NCBI_API_KEY);
  }

  const qs = params.toString();
  return `${baseUrl}${cleanSubPath}${qs ? `?${qs}` : ''}`;
}

export function buildUpstreamHeaders(
  repo: string,
  env: Record<string, string | undefined> = process.env
): Record<string, string> {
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

  if (repo === 'core' && env.CORE_API_KEY) {
    headers.Authorization = `Bearer ${env.CORE_API_KEY}`;
  }

  return headers;
}

export async function fetchUpstreamWithRetry(
  url: string,
  headers: Record<string, string>,
  retries = 1,
  timeoutMs = 11000
): Promise<ProxyResult> {
  const now = Date.now();
  const cached = apiCache.get(url);
  if (cached && cached.expiresAt > now) {
    return { status: cached.status, body: cached.body };
  }

  const inflight = inflightRequests.get(url);
  if (inflight) {
    const res = await inflight;
    return { status: res.status, body: res.body };
  }

  const task = (async (): Promise<CacheEntry> => {
    let lastStatus = 502;
    let lastBody: unknown = { upstreamError: true, results: [], data: [] };

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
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
          if (attempt < retries) {
            const retryAfter = Number(res.headers.get('retry-after') || 1);
            await new Promise((r) => setTimeout(r, Math.min(1500, Math.max(400, retryAfter * 800))));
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

        if (res.status >= 500 && attempt < retries) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }

        return {
          expiresAt: res.status === 404 ? Date.now() + 5 * 60 * 1000 : 0,
          status: 200,
          body: { upstreamError: true, httpStatus: res.status, results: [], data: [] }
        };
      } catch {
        clearTimeout(timer);
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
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
    const result = await task;
    return { status: result.status, body: result.body };
  } finally {
    inflightRequests.delete(url);
  }
}

export async function proxyScholarRequest(
  repo: string,
  restPath: string,
  searchParams: URLSearchParams,
  timeoutMs = 11000
): Promise<ProxyResult> {
  const targetUrl = buildScholarTargetUrl(repo, restPath, searchParams);
  if (!targetUrl) {
    return {
      status: 404,
      body: { upstreamError: true, error: `Unknown repository route: ${repo}`, results: [], data: [] }
    };
  }
  const headers = buildUpstreamHeaders(repo);
  const retries = repo === 'unpaywall' ? 0 : 1;
  const effectiveTimeout = repo === 'unpaywall' ? Math.min(timeoutMs, 5000) : timeoutMs;
  return fetchUpstreamWithRetry(targetUrl, headers, retries, effectiveTimeout);
}
