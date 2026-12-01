import type {
  CitationStyle,
  DriveDoc,
  GeneratedBrief,
  OrcidMatch,
  Paper,
  ReadingListItem,
  RepoSearchStatus,
  SortOption
} from '../types/gyankosh';

/**
 * Reconstructs plain text abstract from OpenAlex's inverted index format.
 */
export function reconstructOpenAlexAbstract(
  invertedIndex: Record<string, number[]> | null | undefined
): string {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  try {
    const words: string[] = [];
    Object.entries(invertedIndex).forEach(([word, positions]) => {
      if (Array.isArray(positions)) {
        positions.forEach((pos) => {
          words[pos] = word;
        });
      }
    });
    return words.filter(Boolean).join(' ');
  } catch {
    return '';
  }
}

/**
 * Normalizes a DOI string for reliable deduplication across APIs.
 */
export function normalizeDoi(rawDoi: string | null | undefined): string | null {
  if (!rawDoi) return null;
  const normalized = rawDoi
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
    .trim();
  return normalized || null;
}

/**
 * Computes a practical relevance score for a paper against the active search query.
 */
export function computeRelevanceScore(
  paper: Pick<Paper, 'title' | 'abstract' | 'venue' | 'authors' | 'sources' | 'doi' | 'citations' | 'year'>,
  rawQuery: string
): number {
  const rawLower = (rawQuery || '').trim().toLowerCase();
  if (!rawLower || rawLower.startsWith('citations of:')) {
    return 0;
  }

  const query = rawLower
    .replace(/\bdoi:[^\s]+/gi, ' ')
    .replace(/\bauthor:(?:"[^"]+"|'[^']+'|[^\s]+)/gi, ' ')
    .replace(/(?:\byear:)?(?:19\d{2}|20\d{2})\s*(?:\.\.|-)\s*(?:19\d{2}|20\d{2})\b/gi, ' ')
    .replace(/\byear:(?:19\d{2}|20\d{2})\b/gi, ' ')
    .replace(/^["']|["']$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!query) {
    return 0;
  }

  const stopWords = new Set([
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
    'in', 'into', 'is', 'it', 'of', 'on', 'or', 'that', 'the', 'to', 'with'
  ]);

  const queryTokens = query
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length > 1 && !stopWords.has(tok));

  const title = (paper.title || '').toLowerCase();
  const abstract = (paper.abstract || '').toLowerCase();
  const venue = (paper.venue || '').toLowerCase();
  const authors = (paper.authors || []).join(' ').toLowerCase();

  let score = 0;

  if (query.length >= 3) {
    if (title.includes(query)) score += 45;
    if (abstract.includes(query)) score += 18;
  }

  if (queryTokens.length > 0) {
    let titleHits = 0;
    let abstractHits = 0;

    queryTokens.forEach((token) => {
      const inTitle = title.includes(token);
      const inAbstract = abstract.includes(token);
      const inAuthors = authors.includes(token);
      const inVenue = venue.includes(token);

      if (inTitle) {
        titleHits += 1;
        score += 16;
      }
      if (inAbstract) {
        abstractHits += 1;
        score += 6;
      }
      if (inAuthors) score += 10;
      if (inVenue) score += 5;
    });

    const titleCoverage = titleHits / queryTokens.length;
    score += titleCoverage * 24;
    if (titleHits === queryTokens.length) score += 14;

    const abstractCoverage = abstractHits / queryTokens.length;
    score += abstractCoverage * 8;
  }

  const sourceCount = Array.isArray(paper.sources) ? paper.sources.length : 0;
  if (sourceCount > 1) score += (sourceCount - 1) * 7;
  if (paper.doi) score += 3;

  const citations = Math.max(0, Number(paper.citations) || 0);
  score += Math.min(15, Math.log10(citations + 1) * 4.5);

  const year = Number(paper.year);
  if (Number.isInteger(year) && year >= 1990 && year <= 2100) {
    score += Math.max(0, Math.min(8, (year - 2000) * 0.35));
  }

  return score;
}

/**
 * Generates clean BibTeX citation string from a unified paper or drive document.
 */
export function generateBibTeX(
  item: Partial<ReadingListItem> & { doi?: string | null }
): string {
  const firstAuthor = (item.authors?.[0] || 'Unknown')
    .split(' ')
    .pop()
    ?.replace(/[^a-zA-Z]/g, '') || 'Unknown';
  const year = item.year || '2025';
  const key = `${firstAuthor}${year}`;
  const cleanTitle = (item.title || 'Untitled').replace(/[{}]/g, '');
  const authorsStr = (item.authors && item.authors.length > 0
    ? item.authors
    : ['Unknown Author']
  ).join(' and ');
  const doiLine = item.doi ? `,\n  doi = {${item.doi}}` : '';
  return `@article{${key},\n  title = {${cleanTitle}},\n  author = {${authorsStr}},\n  journal = {${
    item.venue || 'WASH Research Repository'
  }},\n  year = {${year}}${doiLine}\n}`;
}

/**
 * Generates formatted academic citations across standard styles.
 */
export function formatCitation(
  item: Partial<ReadingListItem> & { doi?: string | null },
  style: CitationStyle
): string {
  const authors = item.authors?.length ? item.authors : ['Unknown Author'];
  const year = item.year || 'n.d.';
  const title = item.title || 'Untitled';
  const venue = item.venue || 'WASH Research Repository';
  const doiStr = item.doi ? `https://doi.org/${item.doi}` : '';

  const formatApaAuthors = (list: string[]) => {
    const formatted = list.map((name) => {
      const parts = name.trim().split(/\s+/);
      if (parts.length === 1) return parts[0];
      const last = parts.pop();
      const initials = parts.map((p) => `${p[0].toUpperCase()}.`).join(' ');
      return `${last}, ${initials}`;
    });
    if (formatted.length === 1) return formatted[0];
    if (formatted.length === 2) return `${formatted[0]}, & ${formatted[1]}`;
    return `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
  };

  const formatMlaAuthors = (list: string[]) => {
    const firstParts = list[0].trim().split(/\s+/);
    const firstFormatted =
      firstParts.length > 1
        ? `${firstParts.pop()}, ${firstParts.join(' ')}`
        : firstParts[0];
    if (list.length === 1) return firstFormatted;
    if (list.length === 2) return `${firstFormatted}, and ${list[1]}`;
    return `${firstFormatted}, et al.`;
  };

  const formatIeeeAuthors = (list: string[]) => {
    const formatted = list.map((name) => {
      const parts = name.trim().split(/\s+/);
      if (parts.length === 1) return parts[0];
      const last = parts.pop();
      const initials = parts.map((p) => `${p[0].toUpperCase()}.`).join(' ');
      return `${initials} ${last}`;
    });
    if (formatted.length === 1) return formatted[0];
    if (formatted.length === 2) return `${formatted[0]} and ${formatted[1]}`;
    return `${formatted.slice(0, -1).join(', ')}, and ${formatted[formatted.length - 1]}`;
  };

  switch (style) {
    case 'APA':
      return `${formatApaAuthors(authors)} (${year}). ${title}. ${venue}.${
        doiStr ? ` ${doiStr}` : ''
      }`;
    case 'MLA':
      return `${formatMlaAuthors(authors)}. "${title}." ${venue}, ${year}${
        doiStr ? `, ${doiStr}` : ''
      }.`;
    case 'Chicago':
      return `${formatMlaAuthors(authors)}. "${title}." ${venue} (${year}).${
        doiStr ? ` ${doiStr}.` : ''
      }`;
    case 'Harvard':
      return `${formatApaAuthors(authors)}, ${year}. ${title}. ${venue}.${
        doiStr ? ` Available at: ${doiStr}` : ''
      }`;
    case 'IEEE':
      return `${formatIeeeAuthors(authors)}, "${title}," ${venue}, ${year}${
        item.doi ? `, doi: ${item.doi}` : ''
      }.`;
    case 'BibTeX':
    default:
      return generateBibTeX(item);
  }
}

export function mergePaperRecord(map: Map<string, Paper>, rec: Paper): void {
  const key = rec.doi ? `doi:${rec.doi}` : rec.id;
  const existing = map.get(key);
  if (existing) {
    const sources = Array.from(new Set([...existing.sources, ...rec.sources]));
    map.set(key, {
      ...existing,
      sources,
      citations: Math.max(existing.citations || 0, rec.citations || 0),
      isOa: existing.isOa || rec.isOa,
      pdfUrl: existing.pdfUrl || rec.pdfUrl,
      openAlexId: existing.openAlexId || rec.openAlexId,
      abstract:
        existing.abstract && existing.abstract.length > (rec.abstract?.length || 0)
          ? existing.abstract
          : rec.abstract || existing.abstract
    });
  } else {
    map.set(key, rec);
  }
}

export interface PaperFilterOptions {
  query: string;
  availableYearsCount: number;
  minAvailableYear: number | null;
  maxAvailableYear: number | null;
  yearRange: { min: number; max: number } | null;
  yearFilter: string;
  oaOnly: boolean;
  sourceFilter: string;
  sortBy: SortOption;
}

export function filterAndSortPapers(
  papers: Paper[],
  opts: PaperFilterOptions
): Paper[] {
  const useSliderFilter =
    opts.availableYearsCount >= 10 &&
    opts.yearRange !== null &&
    opts.minAvailableYear !== null &&
    opts.maxAvailableYear !== null &&
    (opts.yearRange.min > opts.minAvailableYear ||
      opts.yearRange.max < opts.maxAvailableYear);

  const scoredWithIndex = papers
    .map((p, idx) => ({
      paper: p,
      originalIndex: idx,
      relevanceScore:
        opts.sortBy === 'RELEVANCE' ? computeRelevanceScore(p, opts.query) : 0
    }))
    .filter(({ paper: p }) => {
      const pubYear = Number(p.year);
      if (useSliderFilter && opts.yearRange) {
        if (!Number.isInteger(pubYear)) return false;
        if (pubYear < opts.yearRange.min || pubYear > opts.yearRange.max) return false;
      } else if (opts.yearFilter !== 'ALL') {
        if (!Number.isInteger(pubYear) || pubYear !== Number(opts.yearFilter)) return false;
      }
      if (opts.oaOnly && !p.isOa) return false;
      if (opts.sourceFilter !== 'ALL' && !p.sources.includes(opts.sourceFilter)) {
        return false;
      }
      return true;
    });

  scoredWithIndex.sort((a, b) => {
    if (opts.sortBy === 'CITATIONS') {
      return (b.paper.citations || 0) - (a.paper.citations || 0);
    }
    if (opts.sortBy === 'YEAR_DESC') {
      return (b.paper.year || 0) - (a.paper.year || 0);
    }
    if (opts.query.trim().toLowerCase().startsWith('citations of:')) {
      return a.originalIndex - b.originalIndex;
    }
    if (b.relevanceScore !== a.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }
    return a.originalIndex - b.originalIndex;
  });

  return scoredWithIndex.map((entry) => entry.paper);
}

export function buildBriefMarkdown(brief: GeneratedBrief): string {
  const lines = [
    `# ${brief.format}`,
    `**Reference:** ${brief.refNo} | **Date:** ${brief.date}`,
    `**Prepared For:** ${brief.audience}`,
    '',
    '## 1. Executive Synthesis',
    `Synthesizes ${brief.internalSources.length} SPM-NIWAS internal SOPs/reports and ${brief.externalSources.length} peer-reviewed studies.`,
    '',
    '## 2. Consolidated Evidence Base',
    ...brief.allSources.map(
      (s, idx) =>
        `${idx + 1}. **${s.title}** (${s.year || 'N.D.'}) — *${
          s.type === 'internal' ? 'SPM-NIWAS Drive' : s.venue
        }*\n   - ${s.abstract}`
    )
  ];
  return lines.join('\n');
}

export function buildStructuredBrief(items: ReadingListItem[]): GeneratedBrief {
  const internalSources = items.filter((i): i is DriveDoc => i.type === 'internal');
  const externalSources = items.filter((i): i is Paper => i.type !== 'internal');
  return {
    format: 'SPM-NIWAS Technical & Policy Brief',
    refNo: `SPM-NIWAS/PB/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`,
    date: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }),
    audience: 'State PHED Engineers, Rural Development & Mission Directors (JJM / SBM-G)',
    focusQuestion: `Evidence synthesis across ${items.length} curated WASH guidelines and peer-reviewed studies`,
    internalSources,
    externalSources,
    allSources: items
  };
}

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function limitToMaxWords(text: string, maxWords: number): string {
  const words = text.trim() ? text.trim().split(/\s+/) : [];
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(' ');
}

export function capitalizeFirstLetter(text: string): string {
  if (!text) return text;
  return text.replace(/^(\s*)([a-z])/, (_, space, char) => `${space}${char.toUpperCase()}`);
}

export function capitalizeSentences(text: string): string {
  if (!text) return text;
  return text.replace(
    /(^\s*|[.!?]\s+)([a-z])/g,
    (_, prefix, char) => `${prefix}${char.toUpperCase()}`
  );
}

export function capitalizeNameWords(text: string): string {
  return text.replace(/(^\s*|\s+)([a-z])/g, (_, space, char) => `${space}${char.toUpperCase()}`);
}

export function formatIndianMobile(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, '').slice(0, 10);
  if (digitsOnly.length <= 5) return digitsOnly;
  return `${digitsOnly.slice(0, 5)} ${digitsOnly.slice(5)}`;
}

export function isValidIndianMobile(formatted: string): boolean {
  const digits = formatted.replace(/\s+/g, '');
  return /^[6-9]\d{9}$/.test(digits);
}

export function isValidGoogleEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  const match = trimmed.match(/^[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})$/);
  if (!match) return false;
  const domain = match[1];
  if (domain === 'gmail.com' || domain === 'googlemail.com') return true;
  const nonGoogleConsumerDomains = [
    'yahoo.com',
    'yahoo.co.in',
    'yahoo.in',
    'ymail.com',
    'rocketmail.com',
    'outlook.com',
    'hotmail.com',
    'live.com',
    'msn.com',
    'rediffmail.com',
    'icloud.com',
    'me.com',
    'mac.com',
    'protonmail.com',
    'proton.me',
    'zoho.com',
    'aol.com'
  ];
  return !nonGoogleConsumerDomains.includes(domain);
}

export function filterOrcidMatches(
  matches: OrcidMatch[],
  filterText: string
): OrcidMatch[] {
  const q = filterText.trim().toLowerCase();
  if (!q) return matches;
  return matches.filter(
    (author) =>
      author.name.toLowerCase().includes(q) ||
      author.affiliation.toLowerCase().includes(q) ||
      (author.orcid || '').toLowerCase().includes(q)
  );
}

export function resolvePaperUrl(
  paper: Pick<Paper, 'pdfUrl' | 'doi' | 'openAlexId' | 'title'>
): string {
  if (paper.pdfUrl) return paper.pdfUrl;
  if (paper.doi) return `https://doi.org/${paper.doi}`;
  if (paper.openAlexId) return `https://openalex.org/${paper.openAlexId}`;
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(
    paper.title || 'WASH research'
  )}`;
}

export function computeRawPaperCount(statuses: RepoSearchStatus[]): number {
  return statuses.reduce(
    (sum, s) => (s.repoId === 'orcid' ? sum : sum + Math.max(0, s.count || 0)),
    0
  );
}

export function getLoadMoreTargets(
  statuses: RepoSearchStatus[],
  sourceFilter: string
): RepoSearchStatus[] {
  return statuses.filter((s) => {
    if (s.repoId === 'orcid') return false;
    if (s.state === 'loading' || s.state === 'rate-limited') return false;
    if (!s.hasMore) return false;
    if (sourceFilter !== 'ALL' && s.label !== sourceFilter) return false;
    return true;
  });
}

export function canLoadMorePapers(
  statuses: RepoSearchStatus[],
  sourceFilter: string
): boolean {
  return getLoadMoreTargets(statuses, sourceFilter).length > 0;
}

export function formatRepoStatusBadge(status: RepoSearchStatus): string {
  if (status.state === 'loading') {
    return status.count > 0
      ? `${status.label} (${status.count.toLocaleString()}...)`
      : status.label;
  }
  if (status.state === 'rate-limited') {
    return status.count > 0
      ? `${status.label} (${status.count.toLocaleString()} · Quota)`
      : `${status.label} (Quota)`;
  }

  const countText = status.count.toLocaleString();
  const hasMoreTotal =
    typeof status.totalAvailable === 'number' &&
    Number.isFinite(status.totalAvailable) &&
    status.totalAvailable > status.count;
  const countWithTotal = hasMoreTotal
    ? `${countText} of ${status.totalAvailable!.toLocaleString()}`
    : countText;

  if (status.repoId === 'orcid') {
    return `${status.label}: ${countWithTotal}`;
  }
  return `${status.label} (${countWithTotal})`;
}


