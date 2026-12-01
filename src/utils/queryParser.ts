import type {
  BooleanOperator,
  Paper,
  ParsedSearchQuery,
  RepoKey,
  SearchQueryOptions
} from '../types/gyankosh';
import { normalizeDoi } from './researchUtils';

export function parseSearchQuery(
  rawInput: string,
  options?: Partial<SearchQueryOptions>
): ParsedSearchQuery {
  let working = (rawInput || '').trim();
  let author: string | undefined;
  let doi: string | null | undefined;
  let yearMin: number | undefined;
  let yearMax: number | undefined;
  let exactPhrase = Boolean(options?.exactPhrase);
  const booleanMode: BooleanOperator = options?.booleanMode === 'OR' ? 'OR' : 'AND';

  // Extract doi:...
  working = working.replace(
    /\bdoi:([^\s]+)/i,
    (_, rawDoi: string) => {
      const normalized = normalizeDoi(rawDoi);
      if (normalized) doi = normalized;
      return ' ';
    }
  );

  // Extract author:"Full Name" or author:SingleName
  working = working.replace(
    /\bauthor:(?:"([^"]+)"|'([^']+)'|([^\s]+))/i,
    (_, q1: string, q2: string, plain: string) => {
      const candidate = (q1 || q2 || plain || '').trim();
      if (candidate) author = candidate;
      return ' ';
    }
  );

  // Extract year:YYYY..YYYY, year:YYYY-YYYY, or standalone YYYY..YYYY
  working = working.replace(
    /(?:\byear:)?(19\d{2}|20\d{2})\s*(?:\.\.|-)\s*(19\d{2}|20\d{2})\b/i,
    (_, y1: string, y2: string) => {
      const a = Number(y1);
      const b = Number(y2);
      yearMin = Math.min(a, b);
      yearMax = Math.max(a, b);
      return ' ';
    }
  );

  // Extract single year:YYYY
  if (yearMin === undefined && yearMax === undefined) {
    working = working.replace(/\byear:(19\d{2}|20\d{2})\b/i, (_, y: string) => {
      const yr = Number(y);
      yearMin = yr;
      yearMax = yr;
      return ' ';
    });
  }

  let cleanText = working.replace(/\s+/g, ' ').trim();

  // Detect outer quotes around the remaining query
  if (
    cleanText.length >= 2 &&
    ((cleanText.startsWith('"') && cleanText.endsWith('"')) ||
      (cleanText.startsWith("'") && cleanText.endsWith("'")))
  ) {
    exactPhrase = true;
    cleanText = cleanText.slice(1, -1).trim();
  }

  return {
    raw: (rawInput || '').trim(),
    cleanText,
    author,
    doi: doi ?? null,
    yearMin,
    yearMax,
    exactPhrase,
    booleanMode
  };
}

function joinTermsWithBoolean(text: string, mode: BooleanOperator): string {
  const cleaned = text.trim();
  if (!cleaned) return '';
  if (/\b(AND|OR|NOT)\b/.test(cleaned)) return cleaned;
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return cleaned;
  return mode === 'OR' ? tokens.join(' OR ') : tokens.join(' AND ');
}

export function buildEngineQuery(parsed: ParsedSearchQuery, engine: RepoKey): string {
  const baseText = parsed.cleanText;
  const quotedOrBoolean = baseText
    ? parsed.exactPhrase
      ? `"${baseText}"`
      : joinTermsWithBoolean(baseText, parsed.booleanMode)
    : '';

  switch (engine) {
    case 'europepmc': {
      const parts: string[] = [];
      if (quotedOrBoolean) parts.push(quotedOrBoolean);
      if (parsed.author) parts.push(`AUTH:"${parsed.author}"`);
      if (parsed.doi) parts.push(`DOI:"${parsed.doi}"`);
      if (parsed.yearMin && parsed.yearMax) {
        parts.push(`PUB_YEAR:[${parsed.yearMin} TO ${parsed.yearMax}]`);
      }
      return parts.join(' AND ') || parsed.raw;
    }

    case 'pubmed': {
      const parts: string[] = [];
      if (baseText) {
        parts.push(
          parsed.exactPhrase
            ? `"${baseText}"[Title/Abstract]`
            : joinTermsWithBoolean(baseText, parsed.booleanMode)
        );
      }
      if (parsed.author) parts.push(`"${parsed.author}"[Author]`);
      if (parsed.doi) parts.push(`"${parsed.doi}"[Location ID]`);
      if (parsed.yearMin && parsed.yearMax) {
        parts.push(`${parsed.yearMin}:${parsed.yearMax}[Date - Publication]`);
      }
      return parts.join(' AND ') || parsed.raw;
    }

    case 'doaj': {
      const parts: string[] = [];
      if (quotedOrBoolean) parts.push(quotedOrBoolean);
      if (parsed.author) parts.push(`bibjson.author.name:"${parsed.author}"`);
      if (parsed.doi) parts.push(`doi:"${parsed.doi}"`);
      return parts.join(' AND ') || parsed.raw;
    }

    case 'core': {
      const parts: string[] = [];
      if (quotedOrBoolean) parts.push(quotedOrBoolean);
      if (parsed.author) parts.push(`authors:"${parsed.author}"`);
      if (parsed.doi) parts.push(`doi:"${parsed.doi}"`);
      if (parsed.yearMin) parts.push(`yearPublished>=${parsed.yearMin}`);
      if (parsed.yearMax) parts.push(`yearPublished<=${parsed.yearMax}`);
      return parts.join(' AND ') || parsed.raw;
    }

    case 'datacite': {
      const parts: string[] = [];
      if (quotedOrBoolean) parts.push(quotedOrBoolean);
      if (parsed.author) parts.push(`creators.name:"${parsed.author}"`);
      if (parsed.doi) parts.push(`doi:"${parsed.doi}"`);
      if (parsed.yearMin && parsed.yearMax) {
        parts.push(`publicationYear:[${parsed.yearMin} TO ${parsed.yearMax}]`);
      }
      return parts.join(' AND ') || parsed.raw;
    }

    case 'orcid': {
      return parsed.author || baseText || parsed.raw;
    }

    case 'openalex':
    case 'crossref':
    case 'semanticscholar':
    case 'openaire':
    case 'worldbank':
    case 'whoiris':
    default: {
      if (parsed.doi && !baseText && !parsed.author) {
        return parsed.doi;
      }
      const fallbackParts: string[] = [];
      if (baseText) {
        fallbackParts.push(parsed.exactPhrase ? `"${baseText}"` : baseText);
      }
      if (parsed.author) fallbackParts.push(parsed.author);
      if (parsed.doi) fallbackParts.push(parsed.doi);
      return fallbackParts.join(' ') || parsed.raw;
    }
  }
}

export function buildOpenAlexExtraParams(parsed: ParsedSearchQuery): string {
  const filters: string[] = [];
  if (parsed.doi) {
    filters.push(`doi:https://doi.org/${parsed.doi}`);
  }
  if (parsed.yearMin && parsed.yearMax) {
    filters.push(
      parsed.yearMin === parsed.yearMax
        ? `publication_year:${parsed.yearMin}`
        : `publication_year:${parsed.yearMin}-${parsed.yearMax}`
    );
  }
  return filters.length ? `&filter=${encodeURIComponent(filters.join(','))}` : '';
}

export function buildCrossrefExtraParams(parsed: ParsedSearchQuery): string {
  const params: string[] = [];
  if (parsed.author) {
    params.push(`query.author=${encodeURIComponent(parsed.author)}`);
  }
  const filters: string[] = [];
  if (parsed.doi) filters.push(`doi:${parsed.doi}`);
  if (parsed.yearMin) filters.push(`from-pub-date:${parsed.yearMin}-01-01`);
  if (parsed.yearMax) filters.push(`until-pub-date:${parsed.yearMax}-12-31`);
  if (filters.length) {
    params.push(`filter=${encodeURIComponent(filters.join(','))}`);
  }
  return params.length ? `&${params.join('&')}` : '';
}

export function matchesParsedOperators(paper: Paper, parsed: ParsedSearchQuery): boolean {
  if (parsed.doi) {
    if (!paper.doi || normalizeDoi(paper.doi) !== parsed.doi) {
      return false;
    }
  }

  if (parsed.yearMin !== undefined || parsed.yearMax !== undefined) {
    const yr = Number(paper.year);
    if (!Number.isInteger(yr)) return false;
    if (parsed.yearMin !== undefined && yr < parsed.yearMin) return false;
    if (parsed.yearMax !== undefined && yr > parsed.yearMax) return false;
  }

  if (parsed.author) {
    const authorText = (paper.authors || []).join(' ').toLowerCase();
    const tokens = parsed.author
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 1);
    if (tokens.length > 0 && !tokens.every((t) => authorText.includes(t))) {
      return false;
    }
  }

  if (parsed.exactPhrase && parsed.cleanText.length >= 3) {
    const needle = parsed.cleanText.toLowerCase();
    const hay = `${paper.title || ''} ${paper.abstract || ''} ${paper.venue || ''}`.toLowerCase();
    if (!hay.includes(needle)) {
      return false;
    }
  }

  return true;
}

export function countNewPapersSince(
  papers: Array<Pick<Paper, 'id' | 'doi'>>,
  previousIds: string[]
): number {
  if (!previousIds || previousIds.length === 0) return 0;
  const known = new Set(previousIds);
  let newlyFound = 0;
  for (const p of papers) {
    const key = p.doi ? `doi:${p.doi}` : p.id;
    if (!known.has(key) && !known.has(p.id)) {
      newlyFound += 1;
    }
  }
  return newlyFound;
}
