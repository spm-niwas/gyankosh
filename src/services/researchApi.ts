import { REPOSITORY_OPTIONS } from '../data/initialData';
import type {
  OrcidMatch,
  Paper,
  ParsedSearchQuery,
  RepoKey,
  RepoSearchStatus,
  ResearcherProfile,
  SearchQueryOptions,
  SelectedRepos
} from '../types/gyankosh';
import {
  buildCrossrefExtraParams,
  buildEngineQuery,
  buildOpenAlexExtraParams,
  matchesParsedOperators,
  parseSearchQuery
} from '../utils/queryParser';
import {
  mapCoreItem,
  mapCrossrefItem,
  mapDataCiteItem,
  mapDoajItem,
  mapEuropePmcItem,
  mapOpenAireItem,
  mapOpenAlexWork,
  mapPubMedSummary,
  mapWhoIrisItem,
  mapWorldBankDoc,
  type OpenAlexWorkRaw
} from '../utils/researchMappers';
import {
  getLoadMoreTargets,
  mergePaperRecord,
  normalizeDoi
} from '../utils/researchUtils';

const REQUEST_TIMEOUT_MS = 13000;

export interface SearchStreamProgress {
  papers: Paper[];
  orcidMatches: OrcidMatch[];
  statuses: RepoSearchStatus[];
  completedCount: number;
  totalCount: number;
}

export interface SearchPaginationSession {
  query: string;
  parsed: ParsedSearchQuery;
  selectedRepos: SelectedRepos;
  activeRepos: Array<{ id: RepoKey; label: string }>;
  mergedMap: Map<string, Paper>;
  orcidMatches: OrcidMatch[];
  statusMap: Map<RepoKey, RepoSearchStatus>;
  cursors: Partial<Record<RepoKey, number>>;
  enrichedPaperIds: Set<string>;
}

const INITIAL_BATCH_SIZE: Record<Exclude<RepoKey, 'orcid'>, number> = {
  openalex: 100,
  crossref: 100,
  semanticscholar: 50,
  europepmc: 50,
  pubmed: 50,
  doaj: 50,
  core: 25,
  datacite: 50,
  openaire: 50,
  worldbank: 50,
  whoiris: 50
};

const SINGLE_ENGINE_BATCH_SIZE: Record<Exclude<RepoKey, 'orcid'>, number> = {
  openalex: 200,
  crossref: 150,
  semanticscholar: 100,
  europepmc: 100,
  pubmed: 100,
  doaj: 100,
  core: 50,
  datacite: 100,
  openaire: 100,
  worldbank: 100,
  whoiris: 100
};

async function fetchWithTimeout(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function enrichWithUnpaywall(
  papers: Paper[],
  enrichedPaperIds: Set<string>
): Promise<Paper[]> {
  const candidates = papers
    .filter((p) => Boolean(p.doi) && !p.isOa && !enrichedPaperIds.has(p.id))
    .slice(0, 10);
  if (candidates.length === 0) return papers;

  candidates.forEach((p) => enrichedPaperIds.add(p.id));
  const updates = new Map<string, { isOa: boolean; pdfUrl: string | null }>();

  await Promise.allSettled(
    candidates.map(async (paper) => {
      if (!paper.doi) return;
      try {
        const res = await fetchWithTimeout(
          `/api/scholar/unpaywall/${encodeURIComponent(paper.doi)}?email=gyankosh@spmniwas.gov.in`,
          4500
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          upstreamError?: boolean;
          is_oa?: boolean;
          best_oa_location?: {
            url_for_pdf?: string;
            url?: string;
            url_for_landing_page?: string;
          };
        };
        if (data?.upstreamError || !data?.is_oa) return;
        const bestUrl =
          data.best_oa_location?.url_for_pdf ||
          data.best_oa_location?.url ||
          data.best_oa_location?.url_for_landing_page ||
          paper.pdfUrl ||
          null;
        updates.set(paper.id, { isOa: true, pdfUrl: bestUrl });
      } catch {
        // Ignore slow/unavailable Unpaywall lookups
      }
    })
  );

  if (updates.size === 0) return papers;
  return papers.map((p) => {
    const patch = updates.get(p.id);
    if (!patch) return p;
    return {
      ...p,
      isOa: patch.isOa,
      pdfUrl: patch.pdfUrl || p.pdfUrl
    };
  });
}

interface BatchFetchResult {
  matchedCount: number;
  totalAvailable: number | null;
  nextCursor: number;
  hasMore: boolean;
  rateLimited: boolean;
  hadError: boolean;
}

function parseOptionalNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

async function fetchPaperRepoBatch(
  repoId: Exclude<RepoKey, 'orcid'>,
  parsed: ParsedSearchQuery,
  cursor: number | undefined,
  pageSize: number,
  mergedMap: Map<string, Paper>
): Promise<BatchFetchResult> {
  let matchedCount = 0;
  let totalAvailable: number | null = null;
  let hasMore = false;
  let rateLimited = false;
  let hadError = false;
  let nextCursor = cursor ?? 0;

  try {
    switch (repoId) {
      case 'openalex': {
        const page = cursor ?? 1;
        nextCursor = page + 1;
        const engineQuery = buildEngineQuery(parsed, 'openalex');
        const extraParams = buildOpenAlexExtraParams(parsed);
        const searchPart =
          parsed.doi && !parsed.cleanText && !parsed.author
            ? ''
            : `search=${encodeURIComponent(engineQuery)}&`;
        const res = await fetchWithTimeout(
          `/api/scholar/openalex/works?${searchPart}page=${page}&per-page=${pageSize}&mailto=gyankosh@spmniwas.gov.in${extraParams}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          meta?: { count?: number };
          results?: OpenAlexWorkRaw[];
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data.meta?.count);
        const batch = data.results || [];
        batch.forEach((w) => {
          const mapped = mapOpenAlexWork(w);
          if (matchesParsedOperators(mapped, parsed)) {
            matchedCount += 1;
          }
          mergePaperRecord(mergedMap, mapped);
        });
        hasMore =
          batch.length >= pageSize &&
          (totalAvailable == null || page * pageSize < totalAvailable);
        break;
      }

      case 'crossref': {
        const offset = cursor ?? 0;
        const engineQuery = buildEngineQuery(parsed, 'crossref');
        const extraParams = buildCrossrefExtraParams(parsed);
        const res = await fetchWithTimeout(
          `/api/scholar/crossref/works?query=${encodeURIComponent(
            engineQuery
          )}&rows=${pageSize}&offset=${offset}&mailto=gyankosh@spmniwas.gov.in${extraParams}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          message?: { 'total-results'?: number; items?: Array<Record<string, unknown>> };
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data.message?.['total-results']);
        const batch = data.message?.items || [];
        batch.forEach((item) => {
          const mapped = mapCrossrefItem(item);
          if (matchesParsedOperators(mapped, parsed)) {
            matchedCount += 1;
          }
          mergePaperRecord(mergedMap, mapped);
        });
        nextCursor = offset + batch.length;
        hasMore =
          batch.length >= pageSize &&
          (totalAvailable == null || nextCursor < totalAvailable);
        break;
      }

      case 'semanticscholar': {
        const offset = cursor ?? 0;
        const engineQuery = buildEngineQuery(parsed, 'semanticscholar');
        const res = await fetchWithTimeout(
          `/api/scholar/semanticscholar/graph/v1/paper/search?query=${encodeURIComponent(
            engineQuery
          )}&limit=${pageSize}&offset=${offset}&fields=title,authors,year,venue,citationCount,isOpenAccess,openAccessPdf,externalIds,abstract`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          total?: number;
          data?: Array<{
            paperId?: string;
            title?: string;
            authors?: Array<{ name?: string }>;
            year?: number;
            venue?: string;
            citationCount?: number;
            isOpenAccess?: boolean;
            openAccessPdf?: { url?: string };
            externalIds?: { DOI?: string };
            abstract?: string;
          }>;
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data.total);
        const batch = data.data || [];
        batch.forEach((p) => {
          const doi = normalizeDoi(p.externalIds?.DOI);
          const mapped: Paper = {
            id: p.paperId
              ? `s2-${p.paperId}`
              : `s2-${Math.random().toString(36).slice(2)}`,
            title: p.title || 'Untitled Paper',
            authors: (p.authors || [])
              .slice(0, 6)
              .map((a) => a.name)
              .filter((name): name is string => Boolean(name)),
            venue: p.venue || 'Semantic Scholar Index',
            year: p.year || null,
            citations: p.citationCount || 0,
            doi,
            isOa: Boolean(p.isOpenAccess),
            pdfUrl: p.openAccessPdf?.url || (doi ? `https://doi.org/${doi}` : null),
            sources: ['Semantic Scholar'],
            abstract: p.abstract || 'Record indexed via Semantic Scholar literature graph.'
          };
          if (matchesParsedOperators(mapped, parsed)) {
            matchedCount += 1;
          }
          mergePaperRecord(mergedMap, mapped);
        });
        nextCursor = offset + batch.length;
        hasMore =
          batch.length >= pageSize &&
          (totalAvailable == null || nextCursor < totalAvailable);
        break;
      }

      case 'europepmc': {
        const page = cursor ?? 1;
        nextCursor = page + 1;
        const engineQuery = buildEngineQuery(parsed, 'europepmc');
        const res = await fetchWithTimeout(
          `/api/scholar/europepmc/webservices/rest/search?query=${encodeURIComponent(
            engineQuery
          )}&format=json&resultType=lite&page=${page}&pageSize=${pageSize}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          hitCount?: number;
          resultList?: { result?: Array<Record<string, unknown>> };
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data.hitCount);
        const batch = data.resultList?.result || [];
        batch.forEach((item) => {
          const mapped = mapEuropePmcItem(item);
          if (matchesParsedOperators(mapped, parsed)) {
            matchedCount += 1;
          }
          mergePaperRecord(mergedMap, mapped);
        });
        hasMore =
          batch.length >= pageSize &&
          (totalAvailable == null || page * pageSize < totalAvailable);
        break;
      }

      case 'pubmed': {
        const retstart = cursor ?? 0;
        const engineQuery = buildEngineQuery(parsed, 'pubmed');
        const searchRes = await fetchWithTimeout(
          `/api/scholar/pubmed/esearch.fcgi?db=pubmed&term=${encodeURIComponent(
            engineQuery
          )}&retmode=json&retstart=${retstart}&retmax=${pageSize}`
        );
        if (!searchRes.ok) {
          hadError = true;
          break;
        }
        const searchData = (await searchRes.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          esearchresult?: { count?: string; idlist?: string[] };
        };
        if (searchData?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (searchData?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(searchData.esearchresult?.count);
        const ids = searchData.esearchresult?.idlist || [];
        if (ids.length > 0) {
          const summaryRes = await fetchWithTimeout(
            `/api/scholar/pubmed/esummary.fcgi?db=pubmed&id=${encodeURIComponent(
              ids.join(',')
            )}&retmode=json`
          );
          if (!summaryRes.ok) {
            hadError = true;
            break;
          }
          const summaryData = (await summaryRes.json()) as {
            upstreamError?: boolean;
            rateLimited?: boolean;
            result?: Record<string, unknown>;
          };
          if (summaryData?.rateLimited) {
            rateLimited = true;
            break;
          }
          if (summaryData?.upstreamError || !summaryData.result) {
            hadError = true;
            break;
          }
          ids.forEach((uid) => {
            const doc = summaryData.result?.[uid];
            if (doc && typeof doc === 'object') {
              const mapped = mapPubMedSummary(uid, doc as Record<string, unknown>);
              if (mapped) {
                if (matchesParsedOperators(mapped, parsed)) {
                  matchedCount += 1;
                }
                mergePaperRecord(mergedMap, mapped);
              }
            }
          });
        }
        nextCursor = retstart + ids.length;
        hasMore =
          ids.length >= pageSize &&
          (totalAvailable == null || nextCursor < totalAvailable);
        break;
      }

      case 'doaj': {
        const page = cursor ?? 1;
        nextCursor = page + 1;
        const engineQuery = buildEngineQuery(parsed, 'doaj');
        const res = await fetchWithTimeout(
          `/api/scholar/doaj/search/articles/${encodeURIComponent(
            engineQuery
          )}?page=${page}&pageSize=${pageSize}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          total?: number;
          results?: Array<Record<string, unknown>>;
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data.total);
        const batch = data.results || [];
        batch.forEach((item) => {
          const mapped = mapDoajItem(item);
          if (mapped) {
            if (matchesParsedOperators(mapped, parsed)) {
              matchedCount += 1;
            }
            mergePaperRecord(mergedMap, mapped);
          }
        });
        hasMore =
          batch.length >= pageSize &&
          (totalAvailable == null || page * pageSize < totalAvailable);
        break;
      }

      case 'core': {
        const offset = cursor ?? 0;
        const engineQuery = buildEngineQuery(parsed, 'core');
        const res = await fetchWithTimeout(
          `/api/scholar/core/search/works/?q=${encodeURIComponent(
            engineQuery
          )}&limit=${pageSize}&offset=${offset}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          totalHits?: number;
          results?: Array<Record<string, unknown>>;
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data.totalHits);
        const batch = data.results || [];
        batch.forEach((item) => {
          const mapped = mapCoreItem(item);
          if (mapped) {
            if (matchesParsedOperators(mapped, parsed)) {
              matchedCount += 1;
            }
            mergePaperRecord(mergedMap, mapped);
          }
        });
        nextCursor = offset + batch.length;
        hasMore =
          batch.length >= pageSize &&
          (totalAvailable == null || nextCursor < totalAvailable);
        break;
      }

      case 'datacite': {
        const page = cursor ?? 1;
        nextCursor = page + 1;
        const engineQuery = buildEngineQuery(parsed, 'datacite');
        const res = await fetchWithTimeout(
          `/api/scholar/datacite/dois?query=${encodeURIComponent(
            engineQuery
          )}&page[number]=${page}&page[size]=${pageSize}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          meta?: { total?: number };
          data?: Array<Record<string, unknown>>;
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data.meta?.total);
        const batch = data.data || [];
        batch.forEach((item) => {
          const mapped = mapDataCiteItem(item);
          if (mapped) {
            if (matchesParsedOperators(mapped, parsed)) {
              matchedCount += 1;
            }
            mergePaperRecord(mergedMap, mapped);
          }
        });
        hasMore =
          batch.length >= pageSize &&
          (totalAvailable == null || page * pageSize < totalAvailable);
        break;
      }

      case 'openaire': {
        const page = cursor ?? 1;
        nextCursor = page + 1;
        const engineQuery = buildEngineQuery(parsed, 'openaire');
        const dateParams =
          parsed.yearMin && parsed.yearMax
            ? `&fromDateAccepted=${parsed.yearMin}-01-01&toDateAccepted=${parsed.yearMax}-12-31`
            : '';
        const res = await fetchWithTimeout(
          `/api/scholar/openaire/search/publications?keywords=${encodeURIComponent(
            engineQuery
          )}&format=json&page=${page}&size=${pageSize}${dateParams}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          response?: {
            header?: { total?: { $?: unknown } | number | string };
            results?: { result?: Array<Record<string, unknown>> | Record<string, unknown> };
          };
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        const rawHeaderTotal = data.response?.header?.total;
        totalAvailable = parseOptionalNumber(
          typeof rawHeaderTotal === 'object' && rawHeaderTotal !== null
            ? (rawHeaderTotal as { $?: unknown }).$
            : rawHeaderTotal
        );
        const rawResults = data.response?.results?.result;
        const list = Array.isArray(rawResults)
          ? rawResults
          : rawResults
            ? [rawResults]
            : [];
        list.forEach((item) => {
          const mapped = mapOpenAireItem(item);
          if (mapped) {
            if (matchesParsedOperators(mapped, parsed)) {
              matchedCount += 1;
            }
            mergePaperRecord(mergedMap, mapped);
          }
        });
        hasMore =
          list.length >= pageSize &&
          (totalAvailable == null || page * pageSize < totalAvailable);
        break;
      }

      case 'worldbank': {
        const offset = cursor ?? 0;
        const engineQuery = buildEngineQuery(parsed, 'worldbank');
        const res = await fetchWithTimeout(
          `/api/scholar/worldbank/wds?format=json&qterm=${encodeURIComponent(
            engineQuery
          )}&rows=${pageSize}&os=${offset}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          total?: number | string;
          documents?: Record<string, unknown>;
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data.total);
        const entries = data.documents
          ? Object.values(data.documents).filter(
              (entry): entry is Record<string, unknown> =>
                Boolean(entry && typeof entry === 'object' && 'id' in entry)
            )
          : [];
        entries.forEach((entry) => {
          const mapped = mapWorldBankDoc(entry);
          if (mapped) {
            if (matchesParsedOperators(mapped, parsed)) {
              matchedCount += 1;
            }
            mergePaperRecord(mergedMap, mapped);
          }
        });
        nextCursor = offset + entries.length;
        hasMore =
          entries.length >= pageSize &&
          (totalAvailable == null || nextCursor < totalAvailable);
        break;
      }

      case 'whoiris': {
        const page = cursor ?? 0;
        nextCursor = page + 1;
        const engineQuery = buildEngineQuery(parsed, 'whoiris');
        const res = await fetchWithTimeout(
          `/api/scholar/whoiris/discover/search/objects?query=${encodeURIComponent(
            engineQuery
          )}&page=${page}&size=${pageSize}`
        );
        if (!res.ok) {
          hadError = true;
          break;
        }
        const data = (await res.json()) as {
          upstreamError?: boolean;
          rateLimited?: boolean;
          _embedded?: {
            searchResult?: {
              page?: { totalElements?: number };
              _embedded?: {
                objects?: Array<Record<string, unknown>>;
              };
            };
          };
        };
        if (data?.rateLimited) {
          rateLimited = true;
          break;
        }
        if (data?.upstreamError) {
          hadError = true;
          break;
        }
        totalAvailable = parseOptionalNumber(data._embedded?.searchResult?.page?.totalElements);
        const objects = data._embedded?.searchResult?._embedded?.objects || [];
        objects.forEach((obj) => {
          const mapped = mapWhoIrisItem(obj);
          if (mapped) {
            if (matchesParsedOperators(mapped, parsed)) {
              matchedCount += 1;
            }
            mergePaperRecord(mergedMap, mapped);
          }
        });
        hasMore =
          objects.length >= pageSize &&
          (totalAvailable == null || (page + 1) * pageSize < totalAvailable);
        break;
      }
    }
  } catch {
    hadError = true;
  }

  return {
    matchedCount,
    totalAvailable,
    nextCursor,
    hasMore,
    rateLimited,
    hadError
  };
}

function buildSnapshot(session: SearchPaginationSession) {
  const papers = Array.from(session.mergedMap.values()).filter((p) =>
    matchesParsedOperators(p, session.parsed)
  );
  const statuses = session.activeRepos.map((r) => session.statusMap.get(r.id)!);
  const completedCount = statuses.filter((s) => s.state !== 'loading').length;
  return {
    papers,
    orcidMatches: [...session.orcidMatches],
    statuses,
    completedCount,
    totalCount: statuses.length
  };
}

export async function federatedSearch(
  query: string,
  selectedRepos: SelectedRepos,
  options?: Partial<SearchQueryOptions>,
  onProgress?: (progress: SearchStreamProgress) => void
): Promise<{
  papers: Paper[];
  orcidMatches: OrcidMatch[];
  statuses: RepoSearchStatus[];
  session: SearchPaginationSession;
}> {
  const parsed = parseSearchQuery(query, options);
  const activeRepos = REPOSITORY_OPTIONS.filter((r) => selectedRepos[r.id]).map((r) => ({
    id: r.id,
    label: r.label
  }));
  const statusMap = new Map<RepoKey, RepoSearchStatus>();
  activeRepos.forEach((r) => {
    statusMap.set(r.id, {
      repoId: r.id,
      label: r.label,
      state: 'loading',
      count: 0,
      totalAvailable: null,
      hasMore: false
    });
  });

  const session: SearchPaginationSession = {
    query,
    parsed,
    selectedRepos,
    activeRepos,
    mergedMap: new Map<string, Paper>(),
    orcidMatches: [],
    statusMap,
    cursors: {},
    enrichedPaperIds: new Set<string>()
  };

  const emitProgress = () => {
    if (!onProgress) return;
    onProgress(buildSnapshot(session));
  };

  emitProgress();

  const tasks: Array<Promise<void>> = [];

  activeRepos.forEach((repo) => {
    if (repo.id === 'orcid') {
      tasks.push(
        (async () => {
          const authorQuery = buildEngineQuery(parsed, 'orcid');
          let state: RepoSearchStatus['state'] = 'empty';
          let totalAvailable: number | null = null;
          let matches: OrcidMatch[] = [];
          try {
            const res = await fetchWithTimeout(
              `/api/scholar/openalex/authors?search=${encodeURIComponent(
                authorQuery
              )}&per-page=50&mailto=gyankosh@spmniwas.gov.in`
            );
            if (res.ok) {
              const data = (await res.json()) as {
                upstreamError?: boolean;
                meta?: { count?: number };
                results?: Array<{
                  id: string;
                  display_name: string;
                  orcid?: string;
                  last_known_institutions?: Array<{ display_name?: string }>;
                  works_count?: number;
                  summary_stats?: { h_index?: number };
                }>;
              };
              if (!data?.upstreamError) {
                totalAvailable = parseOptionalNumber(data.meta?.count);
                matches = (data.results || []).map((a) => ({
                  id: a.id,
                  name: a.display_name,
                  orcid: a.orcid ? a.orcid.replace('https://orcid.org/', '') : '',
                  affiliation:
                    a.last_known_institutions?.[0]?.display_name ||
                    'Affiliated Research Institution',
                  worksCount: a.works_count || 0,
                  hIndex: a.summary_stats?.h_index || 0
                }));
              }
            }
          } catch {
            matches = [];
          }

          if (matches.length === 0) {
            try {
              const orcidRes = await fetchWithTimeout(
                `/api/scholar/orcid/expanded-search/?q=${encodeURIComponent(
                  authorQuery
                )}&rows=50`
              );
              if (orcidRes.ok) {
                const orcidData = (await orcidRes.json()) as {
                  upstreamError?: boolean;
                  'num-found'?: number;
                  'expanded-result'?: Array<{
                    'orcid-id'?: string;
                    'given-names'?: string;
                    'family-names'?: string;
                    'credit-name'?: string;
                    'institution-name'?: string[];
                  }>;
                };
                if (!orcidData?.upstreamError) {
                  totalAvailable = parseOptionalNumber(orcidData['num-found']);
                  matches = (orcidData['expanded-result'] || [])
                    .filter((r) => r['orcid-id'])
                    .map((r) => ({
                      id: `orcid-${r['orcid-id']}`,
                      name:
                        r['credit-name'] ||
                        [r['given-names'], r['family-names']].filter(Boolean).join(' ') ||
                        'ORCID Researcher',
                      orcid: r['orcid-id'] || '',
                      affiliation:
                        r['institution-name']?.[0] || 'Affiliated Research Institution',
                      worksCount: 0,
                      hIndex: 0
                    }));
                }
              }
            } catch {
              state = 'error';
            }
          }

          session.orcidMatches = matches;
          if (matches.length > 0) {
            state = 'done';
          }
          session.statusMap.set('orcid', {
            repoId: 'orcid',
            label: repo.label,
            state,
            count: matches.length,
            totalAvailable,
            hasMore:
              matches.length > 0 &&
              totalAvailable != null &&
              matches.length < totalAvailable
          });
          emitProgress();
        })()
      );
      return;
    }

    const paperRepoId = repo.id;
    tasks.push(
      (async () => {
        const result = await fetchPaperRepoBatch(
          paperRepoId,
          parsed,
          undefined,
          INITIAL_BATCH_SIZE[paperRepoId],
          session.mergedMap
        );
        session.cursors[paperRepoId] = result.nextCursor;
        const state: RepoSearchStatus['state'] = result.rateLimited
          ? 'rate-limited'
          : result.hadError && result.matchedCount === 0
            ? 'error'
            : result.matchedCount > 0
              ? 'done'
              : 'empty';
        session.statusMap.set(paperRepoId, {
          repoId: paperRepoId,
          label: repo.label,
          state,
          count: result.matchedCount,
          totalAvailable: result.totalAvailable,
          hasMore: !result.rateLimited && !result.hadError && result.hasMore
        });
        emitProgress();
      })()
    );
  });

  await Promise.allSettled(tasks);

  const snapshot = buildSnapshot(session);
  const enrichedPapers = await enrichWithUnpaywall(
    snapshot.papers,
    session.enrichedPaperIds
  );
  const finalProgress: SearchStreamProgress = {
    ...snapshot,
    papers: enrichedPapers
  };
  if (onProgress) {
    onProgress(finalProgress);
  }

  return {
    papers: enrichedPapers,
    orcidMatches: finalProgress.orcidMatches,
    statuses: finalProgress.statuses,
    session
  };
}

export async function loadMorePapers(
  session: SearchPaginationSession,
  sourceFilter: string,
  onProgress?: (progress: SearchStreamProgress) => void
): Promise<{
  papers: Paper[];
  statuses: RepoSearchStatus[];
  addedPaperCount: number;
}> {
  const beforeCount = Array.from(session.mergedMap.values()).filter((p) =>
    matchesParsedOperators(p, session.parsed)
  ).length;
  const targets = getLoadMoreTargets(
    session.activeRepos.map((r) => session.statusMap.get(r.id)!),
    sourceFilter
  );

  if (targets.length === 0) {
    const current = buildSnapshot(session);
    return {
      papers: current.papers,
      statuses: current.statuses,
      addedPaperCount: 0
    };
  }

  const isSingleEngine = sourceFilter !== 'ALL' && targets.length === 1;

  targets.forEach((target) => {
    const existing = session.statusMap.get(target.repoId);
    if (existing) {
      session.statusMap.set(target.repoId, { ...existing, state: 'loading' });
    }
  });
  if (onProgress) {
    onProgress(buildSnapshot(session));
  }

  await Promise.allSettled(
    targets.map(async (target) => {
      if (target.repoId === 'orcid') return;
      const paperRepoId = target.repoId;
      const existing = session.statusMap.get(paperRepoId);
      const prevCount = existing?.count || 0;
      const prevTotal = existing?.totalAvailable ?? null;
      const batchSize = isSingleEngine
        ? SINGLE_ENGINE_BATCH_SIZE[paperRepoId]
        : INITIAL_BATCH_SIZE[paperRepoId];

      const result = await fetchPaperRepoBatch(
        paperRepoId,
        session.parsed,
        session.cursors[paperRepoId],
        batchSize,
        session.mergedMap
      );
      session.cursors[paperRepoId] = result.nextCursor;
      const nextCount = prevCount + result.matchedCount;
      const nextTotal = result.totalAvailable ?? prevTotal;
      const nextState: RepoSearchStatus['state'] = result.rateLimited
        ? 'rate-limited'
        : result.hadError && prevCount === 0
          ? 'error'
          : nextCount > 0
            ? 'done'
            : 'empty';

      session.statusMap.set(paperRepoId, {
        repoId: paperRepoId,
        label: target.label,
        state: nextState,
        count: nextCount,
        totalAvailable: nextTotal,
        hasMore: !result.rateLimited && !result.hadError && result.hasMore
      });
      if (onProgress) {
        onProgress(buildSnapshot(session));
      }
    })
  );

  const snapshot = buildSnapshot(session);
  const enrichedPapers = await enrichWithUnpaywall(
    snapshot.papers,
    session.enrichedPaperIds
  );
  if (onProgress) {
    onProgress({
      ...snapshot,
      papers: enrichedPapers
    });
  }

  return {
    papers: enrichedPapers,
    statuses: snapshot.statuses,
    addedPaperCount: Math.max(0, enrichedPapers.length - beforeCount)
  };
}

export async function fetchCitingWorks(paper: Paper): Promise<Paper[] | null> {
  try {
    let workId = paper.openAlexId;
    if (!workId && paper.doi) {
      const lookupRes = await fetchWithTimeout(
        `/api/scholar/openalex/works/https://doi.org/${encodeURIComponent(paper.doi)}`
      );
      if (lookupRes.ok) {
        const lookupData = (await lookupRes.json()) as {
          upstreamError?: boolean;
          id?: string;
        };
        if (!lookupData?.upstreamError) {
          workId = lookupData.id?.split('/').pop() || null;
        }
      }
    }

    if (workId) {
      const res = await fetchWithTimeout(
        `/api/scholar/openalex/works?filter=cites:${encodeURIComponent(
          workId
        )}&per-page=35&sort=cited_by_count:desc`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          upstreamError?: boolean;
          results?: OpenAlexWorkRaw[];
        };
        if (!data?.upstreamError && (data.results || []).length > 0) {
          return (data.results || []).map(mapOpenAlexWork);
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchResearcherProfile(
  nameQuery: string,
  orcidId: string
): Promise<{ profile: ResearcherProfile | null; works: Paper[]; error: string | null }> {
  const cleanOrcid = (orcidId || '')
    .trim()
    .replace(/^https?:\/\/orcid\.org\//i, '');
  const cleanName = (nameQuery || '').trim();

  interface OpenAlexAuthorRaw {
    upstreamError?: boolean;
    id?: string;
    display_name?: string;
    orcid?: string;
    last_known_institutions?: Array<{ display_name?: string }>;
    works_count?: number;
    cited_by_count?: number;
    summary_stats?: { h_index?: number };
  }

  interface OrcidExpandedEntry {
    'orcid-id'?: string;
    'given-names'?: string;
    'family-names'?: string;
    'credit-name'?: string;
    'institution-name'?: string[];
  }

  interface OrcidWorksGroup {
    'external-ids'?: {
      'external-id'?: Array<{ 'external-id-type'?: string; 'external-id-value'?: string }>;
    };
    'work-summary'?: Array<{
      'put-code'?: number;
      title?: { title?: { value?: string } };
      'journal-title'?: { value?: string };
      'publication-date'?: { year?: { value?: string } };
      url?: { value?: string };
    }>;
  }

  try {
    let author: OpenAlexAuthorRaw | null = null;
    let resolvedOrcid = cleanOrcid;
    let resolvedName = cleanName;
    let resolvedAffiliation = '';

    // 1. Try OpenAlex first (fast when rate limit budget is available)
    if (cleanOrcid) {
      try {
        const orcidRes = await fetchWithTimeout(
          `/api/scholar/openalex/authors/https://orcid.org/${encodeURIComponent(
            cleanOrcid
          )}?mailto=gyankosh@spmniwas.gov.in`
        );
        if (orcidRes.ok) {
          const candidate = (await orcidRes.json()) as OpenAlexAuthorRaw;
          if (!candidate?.upstreamError && candidate?.id) {
            author = candidate;
          }
        }
      } catch {
        author = null;
      }
    }

    if (!author && cleanName) {
      try {
        const nameRes = await fetchWithTimeout(
          `/api/scholar/openalex/authors?search=${encodeURIComponent(
            cleanName
          )}&per-page=1&mailto=gyankosh@spmniwas.gov.in`
        );
        if (nameRes.ok) {
          const nameData = (await nameRes.json()) as {
            upstreamError?: boolean;
            results?: OpenAlexAuthorRaw[];
          };
          if (!nameData?.upstreamError) {
            author = nameData.results?.[0] || null;
          }
        }
      } catch {
        author = null;
      }
    }

    if (author) {
      resolvedName = author.display_name || resolvedName || 'Researcher';
      resolvedOrcid = author.orcid
        ? author.orcid.replace(/^https?:\/\/orcid\.org\//i, '')
        : resolvedOrcid;
      resolvedAffiliation = author.last_known_institutions?.[0]?.display_name || '';
    }

    // 2. ORCID Public API fallback/enrichment when OpenAlex is unavailable or missing ORCID
    if (!resolvedOrcid && cleanName) {
      try {
        const expRes = await fetchWithTimeout(
          `/api/scholar/orcid/expanded-search/?q=${encodeURIComponent(cleanName)}&rows=5`
        );
        if (expRes.ok) {
          const expData = (await expRes.json()) as {
            upstreamError?: boolean;
            'expanded-result'?: OrcidExpandedEntry[];
          };
          const entries = !expData?.upstreamError ? expData['expanded-result'] || [] : [];
          const lowerTokens = cleanName.toLowerCase().split(/\s+/).filter(Boolean);
          const best =
            entries.find((e) => {
              const full = [e['credit-name'], e['given-names'], e['family-names']]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
              return lowerTokens.every((t) => full.includes(t));
            }) || entries[0];
          if (best?.['orcid-id']) {
            resolvedOrcid = best['orcid-id'];
            resolvedName =
              resolvedName ||
              best['credit-name'] ||
              [best['given-names'], best['family-names']].filter(Boolean).join(' ');
            resolvedAffiliation =
              resolvedAffiliation || best['institution-name']?.[0] || '';
          }
        }
      } catch {
        // Proceed with Crossref fallback if needed
      }
    }

    if (resolvedOrcid && (!resolvedAffiliation || !resolvedName)) {
      try {
        const recRes = await fetchWithTimeout(
          `/api/scholar/orcid/${encodeURIComponent(resolvedOrcid)}/record`
        );
        if (recRes.ok) {
          const rec = (await recRes.json()) as {
            upstreamError?: boolean;
            person?: {
              name?: {
                'credit-name'?: { value?: string };
                'given-names'?: { value?: string };
                'family-name'?: { value?: string };
              };
            };
            'activities-summary'?: {
              employments?: {
                'affiliation-group'?: Array<{
                  summaries?: Array<{
                    'employment-summary'?: {
                      organization?: { name?: string };
                    };
                  }>;
                }>;
              };
            };
          };
          if (!rec?.upstreamError) {
            const personName = rec.person?.name;
            const orcidFullName =
              personName?.['credit-name']?.value ||
              [personName?.['given-names']?.value, personName?.['family-name']?.value]
                .filter(Boolean)
                .join(' ');
            if (orcidFullName && (!resolvedName || resolvedName === cleanName)) {
              resolvedName = orcidFullName;
            }
            const empOrg =
              rec['activities-summary']?.employments?.['affiliation-group']?.[0]?.summaries?.[0]?.[
                'employment-summary'
              ]?.organization?.name;
            if (empOrg && !resolvedAffiliation) {
              resolvedAffiliation = empOrg;
            }
          }
        }
      } catch {
        // Optional enrichment
      }
    }

    const authorIdShort = author?.id
      ? String(author.id).split('/').filter(Boolean).pop() || ''
      : '';

    let worksList: Paper[] = [];
    if (authorIdShort) {
      try {
        const worksRes = await fetchWithTimeout(
          `/api/scholar/openalex/works?filter=authorships.author.id:${encodeURIComponent(
            authorIdShort
          )}&sort=publication_year:desc&per-page=50&mailto=gyankosh@spmniwas.gov.in`
        );
        if (worksRes.ok) {
          const worksData = (await worksRes.json()) as {
            upstreamError?: boolean;
            results?: OpenAlexWorkRaw[];
          };
          if (!worksData?.upstreamError) {
            worksList = (worksData.results || []).map(mapOpenAlexWork);
          }
        }
      } catch {
        worksList = [];
      }
    }

    // 3. Fetch works from ORCID Public API if OpenAlex returned none
    if (worksList.length === 0 && resolvedOrcid) {
      try {
        const orcidWorksRes = await fetchWithTimeout(
          `/api/scholar/orcid/${encodeURIComponent(resolvedOrcid)}/works`
        );
        if (orcidWorksRes.ok) {
          const orcidWorksData = (await orcidWorksRes.json()) as {
            upstreamError?: boolean;
            group?: OrcidWorksGroup[];
          };
          const groups = !orcidWorksData?.upstreamError
            ? (orcidWorksData.group || []).slice(0, 60)
            : [];
          worksList = groups
            .map((g, idx): Paper | null => {
              const summary = g['work-summary']?.[0];
              if (!summary) return null;
              const title = summary.title?.title?.value?.trim();
              if (!title) return null;
              const extIds = g['external-ids']?.['external-id'] || [];
              const rawDoi = extIds.find(
                (e) => e['external-id-type']?.toLowerCase() === 'doi'
              )?.['external-id-value'];
              const doi = normalizeDoi(rawDoi);
              const yearVal = Number(summary['publication-date']?.year?.value);
              return {
                id: doi ? `orcid-doi-${doi}` : `orcid-work-${summary['put-code'] || idx}`,
                title,
                authors: [resolvedName || cleanName || 'Researcher'],
                venue: summary['journal-title']?.value || 'ORCID Indexed Publication',
                year: Number.isInteger(yearVal) && yearVal > 1900 ? yearVal : null,
                citations: 0,
                doi,
                isOa: false,
                pdfUrl: doi ? `https://doi.org/${doi}` : summary.url?.value || null,
                sources: ['ORCID'],
                abstract: 'Publication record synchronized from ORCID Public Registry.'
              };
            })
            .filter((item): item is Paper => item !== null)
            .sort((a, b) => (b.year || 0) - (a.year || 0));
        }
      } catch {
        // Fallback to Crossref below
      }
    }

    // 4. Crossref Author query to enrich citations or supply publications if still empty
    const searchTarget = cleanName || resolvedName;
    if (searchTarget) {
      try {
        const crRes = await fetchWithTimeout(
          `/api/scholar/crossref/works?query.author=${encodeURIComponent(
            searchTarget
          )}&rows=40&sort=is-referenced-by-count&order=desc&mailto=gyankosh@spmniwas.gov.in`
        );
        if (crRes.ok) {
          const crData = (await crRes.json()) as {
            upstreamError?: boolean;
            message?: { items?: Array<Record<string, unknown>> };
          };
          if (!crData?.upstreamError) {
            const crWorks = (crData.message?.items || []).map(mapCrossrefItem);
            const targetTokens = searchTarget
              .toLowerCase()
              .split(/[^a-z0-9]+/)
              .filter((t) => t.length > 2);
            const matchingCr = crWorks.filter((w) => {
              const authorStr = w.authors.join(' ').toLowerCase();
              return targetTokens.some((tok) => authorStr.includes(tok));
            });

            if (worksList.length === 0) {
              worksList = matchingCr.length > 0 ? matchingCr : crWorks;
            } else {
              const crByDoi = new Map<string, Paper>();
              matchingCr.forEach((w) => {
                if (w.doi) crByDoi.set(w.doi, w);
              });
              worksList = worksList.map((w) => {
                const match = w.doi ? crByDoi.get(w.doi) : undefined;
                if (!match) return w;
                return {
                  ...w,
                  citations: Math.max(w.citations || 0, match.citations || 0),
                  authors: match.authors.length > 1 ? match.authors : w.authors
                };
              });
            }
          }
        }
      } catch {
        // Ignore Crossref error if ORCID works already exist
      }
    }

    if (!author && !resolvedOrcid && worksList.length === 0) {
      return {
        profile: null,
        works: [],
        error: 'No matching researcher profile found in ORCID / Crossref.'
      };
    }

    const totalCitations =
      author?.cited_by_count || worksList.reduce((sum, w) => sum + (w.citations || 0), 0);
    const totalWorks = Math.max(author?.works_count || 0, worksList.length);
    const computedHIndex =
      author?.summary_stats?.h_index ||
      worksList
        .map((w) => w.citations || 0)
        .sort((a, b) => b - a)
        .reduce((h, c, idx) => (c >= idx + 1 ? idx + 1 : h), 0);

    return {
      profile: {
        name: resolvedName || cleanName || 'Researcher',
        orcid: resolvedOrcid,
        affiliation:
          resolvedAffiliation || 'WASH & Environmental Engineering Research',
        worksCount: totalWorks,
        citedByCount: totalCitations,
        hIndex: computedHIndex,
        bio: `Indexed scholarly profile with ${totalWorks} works and ${totalCitations} total citations across ORCID and scholarly registries.`
      },
      works: worksList,
      error: null
    };
  } catch {
    return {
      profile: null,
      works: [],
      error: 'Could not retrieve researcher profile right now.'
    };
  }
}
