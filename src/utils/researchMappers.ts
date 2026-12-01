import type { Paper } from '../types/gyankosh';
import { normalizeDoi, reconstructOpenAlexAbstract } from './researchUtils';

export function extractYear(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw >= 1900 && raw <= 2100 ? raw : null;
  }
  if (typeof raw === 'string') {
    const match = raw.match(/\b(19\d{2}|20\d{2}|2100)\b/);
    if (match) {
      const yr = Number(match[1]);
      return Number.isInteger(yr) && yr >= 1900 && yr <= 2100 ? yr : null;
    }
  }
  return null;
}

export function stripHtml(raw: unknown): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface OpenAlexWorkRaw {
  id?: string;
  doi?: string;
  title?: string;
  publication_year?: number;
  cited_by_count?: number;
  open_access?: { is_oa?: boolean; oa_url?: string };
  primary_location?: {
    pdf_url?: string;
    landing_page_url?: string;
    source?: { display_name?: string };
  };
  authorships?: Array<{ author?: { display_name?: string } }>;
  abstract_inverted_index?: Record<string, number[]>;
}

export function mapOpenAlexWork(w: OpenAlexWorkRaw): Paper {
  const doi = normalizeDoi(w.doi);
  const oaPdf =
    w.open_access?.oa_url ||
    w.primary_location?.pdf_url ||
    w.primary_location?.landing_page_url ||
    (doi ? `https://doi.org/${doi}` : null);

  return {
    id: w.id || `oa-${Math.random().toString(36).slice(2)}`,
    openAlexId: w.id ? w.id.split('/').pop() || null : null,
    title: w.title || 'Untitled Research Work',
    authors: (w.authorships || [])
      .slice(0, 6)
      .map((a) => a.author?.display_name)
      .filter((name): name is string => Boolean(name)),
    venue: w.primary_location?.source?.display_name || 'OpenAlex Scholarly Index',
    year: w.publication_year || null,
    citations: w.cited_by_count || 0,
    doi,
    isOa: Boolean(w.open_access?.is_oa),
    pdfUrl: oaPdf,
    sources: ['OpenAlex'],
    abstract:
      reconstructOpenAlexAbstract(w.abstract_inverted_index) ||
      'Abstract indexed via OpenAlex scholarly metadata graph.'
  };
}

export function mapCrossrefItem(item: Record<string, unknown>): Paper {
  const doi = normalizeDoi(item.DOI as string | undefined);
  const publishedParts = (
    item.published as { 'date-parts'?: number[][] } | undefined
  )?.['date-parts']?.[0]?.[0];
  const createdParts = (
    item.created as { 'date-parts'?: number[][] } | undefined
  )?.['date-parts']?.[0]?.[0];
  const year = extractYear(publishedParts || createdParts);

  const rawAuthors =
    (item.author as Array<{ given?: string; family?: string }> | undefined) || [];
  const authors = rawAuthors
    .slice(0, 6)
    .map((a) => [a.given, a.family].filter(Boolean).join(' '))
    .filter(Boolean);

  const cleanAbstract = stripHtml(item.abstract);

  const links =
    (item.link as Array<{ 'content-type'?: string; URL?: string }> | undefined) || [];
  const pdfLink = links.find((l) => l['content-type'] === 'application/pdf')?.URL;
  const containerTitle = item['container-title'];
  const venue =
    (Array.isArray(containerTitle) ? containerTitle[0] : (containerTitle as string)) ||
    'Crossref Registry';

  return {
    id: doi ? `cr-${doi}` : `cr-${Math.random().toString(36).slice(2)}`,
    title: Array.isArray(item.title)
      ? String(item.title[0] || 'Untitled')
      : String(item.title || 'Untitled'),
    authors: authors.length ? authors : ['Crossref Contributor'],
    venue,
    year,
    citations: Number(item['is-referenced-by-count']) || 0,
    doi,
    isOa: Boolean(pdfLink),
    pdfUrl: pdfLink || (doi ? `https://doi.org/${doi}` : (item.URL as string) || null),
    sources: ['Crossref'],
    abstract:
      cleanAbstract || 'Bibliographic record retrieved from Crossref DOI registry.'
  };
}

export function mapEuropePmcItem(item: Record<string, unknown>): Paper {
  const doi = normalizeDoi(item.doi as string | undefined);
  const pmid = item.pmid ? String(item.pmid) : '';
  const pmcid = item.pmcid ? String(item.pmcid) : '';
  const authors = String(item.authorString || '')
    .split(',')
    .map((s) => s.replace(/\.$/, '').trim())
    .filter(Boolean)
    .slice(0, 6);

  const fullTextList = (
    item.fullTextUrlList as {
      fullTextUrl?: Array<{ documentStyle?: string; url?: string }>;
    } | undefined
  )?.fullTextUrl;
  const pdfEntry =
    fullTextList?.find((u) => u.documentStyle === 'pdf')?.url ||
    fullTextList?.find((u) => u.url)?.url;

  const isOa = item.isOpenAccess === 'Y' || Boolean(pmcid) || Boolean(pdfEntry);
  const fallbackUrl = pmcid
    ? `https://europepmc.org/article/PMC/${pmcid.replace(/^PMC/i, '')}`
    : doi
      ? `https://doi.org/${doi}`
      : pmid
        ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
        : null;

  return {
    id: doi ? `epmc-${doi}` : `epmc-${String(item.id || pmid || Math.random().toString(36).slice(2))}`,
    title: stripHtml(item.title) || 'Untitled Biomedical Work',
    authors: authors.length ? authors : ['Europe PMC Contributor'],
    venue: String(item.journalTitle || item.bookTitle || 'Europe PMC Biomedical Index'),
    year: extractYear(item.pubYear),
    citations: Number(item.citedByCount) || 0,
    doi,
    isOa,
    pdfUrl: pdfEntry || fallbackUrl,
    sources: ['Europe PMC'],
    abstract:
      stripHtml(item.abstractText) ||
      'Biomedical and environmental health record retrieved from Europe PMC.'
  };
}

export function mapPubMedSummary(uid: string, doc: Record<string, unknown>): Paper | null {
  const title = stripHtml(doc.title);
  if (!title) return null;

  const articleIds =
    (doc.articleids as Array<{ idtype?: string; value?: string }> | undefined) || [];
  const rawDoi = articleIds.find((a) => a.idtype === 'doi')?.value;
  const pmcid = articleIds.find((a) => a.idtype === 'pmc')?.value;
  const doi = normalizeDoi(rawDoi);

  const rawAuthors = (doc.authors as Array<{ name?: string }> | undefined) || [];
  const authors = rawAuthors
    .slice(0, 6)
    .map((a) => a.name)
    .filter((name): name is string => Boolean(name));

  const isOa = Boolean(pmcid);
  const pdfUrl = pmcid
    ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/`
    : doi
      ? `https://doi.org/${doi}`
      : `https://pubmed.ncbi.nlm.nih.gov/${uid}/`;

  return {
    id: doi ? `pmid-${doi}` : `pmid-${uid}`,
    title,
    authors: authors.length ? authors : ['PubMed Indexed Author'],
    venue: String(doc.fulljournalname || doc.source || 'NCBI PubMed'),
    year: extractYear(doc.pubdate),
    citations: 0,
    doi,
    isOa,
    pdfUrl,
    sources: ['PubMed'],
    abstract: `Indexed in NCBI PubMed (PMID: ${uid}).${pmcid ? ` Full text available via PubMed Central (${pmcid}).` : ''}`
  };
}

export function mapDoajItem(item: Record<string, unknown>): Paper | null {
  const bib = (item.bibjson as Record<string, unknown> | undefined) || {};
  const title = stripHtml(bib.title);
  if (!title) return null;

  const identifiers =
    (bib.identifier as Array<{ type?: string; id?: string }> | undefined) || [];
  const doi = normalizeDoi(
    identifiers.find((i) => i.type?.toLowerCase() === 'doi')?.id
  );

  const rawAuthors = (bib.author as Array<{ name?: string }> | undefined) || [];
  const authors = rawAuthors
    .slice(0, 6)
    .map((a) => a.name)
    .filter((name): name is string => Boolean(name));

  const links = (bib.link as Array<{ type?: string; url?: string }> | undefined) || [];
  const fulltextUrl =
    links.find((l) => l.type === 'fulltext')?.url || links[0]?.url || null;

  const journal = bib.journal as { title?: string } | undefined;

  return {
    id: doi ? `doaj-${doi}` : `doaj-${String(item.id || Math.random().toString(36).slice(2))}`,
    title,
    authors: authors.length ? authors : ['DOAJ Contributor'],
    venue: journal?.title || 'DOAJ Open Access Journal',
    year: extractYear(bib.year),
    citations: 0,
    doi,
    isOa: true,
    pdfUrl: fulltextUrl || (doi ? `https://doi.org/${doi}` : null),
    sources: ['DOAJ'],
    abstract:
      stripHtml(bib.abstract) || 'Peer-reviewed open-access article indexed in DOAJ.'
  };
}

export function mapCoreItem(item: Record<string, unknown>): Paper | null {
  const title = stripHtml(item.title);
  if (!title) return null;

  const doi = normalizeDoi(item.doi as string | undefined);
  const rawAuthors = (item.authors as Array<{ name?: string }> | undefined) || [];
  const authors = rawAuthors
    .slice(0, 6)
    .map((a) => a.name)
    .filter((name): name is string => Boolean(name));

  const sourceUrls = (item.sourceFulltextUrls as string[] | undefined) || [];
  const downloadUrl =
    (item.downloadUrl as string | undefined) ||
    sourceUrls[0] ||
    (doi ? `https://doi.org/${doi}` : null);
  const journals = (item.journals as Array<{ title?: string }> | undefined) || [];

  return {
    id: doi ? `core-${doi}` : `core-${String(item.id || Math.random().toString(36).slice(2))}`,
    title,
    authors: authors.length ? authors : ['CORE Repository Contributor'],
    venue: journals[0]?.title || String(item.publisher || 'CORE Open Research Repository'),
    year: extractYear(item.yearPublished || item.publishedDate),
    citations: Number(item.citationCount) || 0,
    doi,
    isOa: Boolean(item.downloadUrl || sourceUrls.length > 0),
    pdfUrl: downloadUrl,
    sources: ['CORE'],
    abstract:
      stripHtml(item.abstract) ||
      'Open-access institutional repository paper aggregated by CORE.'
  };
}

export function mapDataCiteItem(item: Record<string, unknown>): Paper | null {
  const attr = (item.attributes as Record<string, unknown> | undefined) || {};
  const titles = (attr.titles as Array<{ title?: string }> | undefined) || [];
  const title = stripHtml(titles[0]?.title);
  if (!title) return null;

  const doi = normalizeDoi((attr.doi as string | undefined) || (item.id as string | undefined));
  const creators =
    (attr.creators as Array<{ name?: string; givenName?: string; familyName?: string }> | undefined) ||
    [];
  const authors = creators
    .slice(0, 6)
    .map((c) => c.name || [c.givenName, c.familyName].filter(Boolean).join(' '))
    .filter(Boolean);

  const descriptions =
    (attr.descriptions as Array<{ description?: string }> | undefined) || [];

  return {
    id: doi ? `dc-${doi}` : `dc-${String(item.id || Math.random().toString(36).slice(2))}`,
    title,
    authors: authors.length ? authors : ['DataCite Contributor'],
    venue: String(attr.publisher || 'DataCite Research Repository'),
    year: extractYear(attr.publicationYear),
    citations: Number(attr.citationCount) || 0,
    doi,
    isOa: false,
    pdfUrl: (attr.url as string | undefined) || (doi ? `https://doi.org/${doi}` : null),
    sources: ['DataCite'],
    abstract:
      stripHtml(descriptions[0]?.description) ||
      'Research paper, dataset, or technical report registered via DataCite DOI.'
  };
}

function unwrapOpenAireText(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    const preferred =
      val.find((v) => typeof v === 'object' && v !== null && (v as { '@classid'?: string })['@classid'] === 'main title') ||
      val[0];
    return unwrapOpenAireText(preferred);
  }
  if (typeof val === 'object' && val !== null) {
    const obj = val as { $?: unknown };
    return typeof obj.$ === 'string' ? obj.$ : '';
  }
  return '';
}

export function mapOpenAireItem(item: Record<string, unknown>): Paper | null {
  const metadata = item.metadata as
    | { 'oaf:entity'?: { 'oaf:result'?: Record<string, unknown> } }
    | undefined;
  const entity = metadata?.['oaf:entity']?.['oaf:result'];
  if (!entity) return null;

  const title = stripHtml(unwrapOpenAireText(entity.title));
  if (!title) return null;

  const creatorRaw = entity.creator;
  const creatorArr = Array.isArray(creatorRaw) ? creatorRaw : creatorRaw ? [creatorRaw] : [];
  const authors = creatorArr
    .slice(0, 6)
    .map((c) => unwrapOpenAireText(c))
    .filter(Boolean);

  const pidRaw = entity.pid;
  const pidArr = Array.isArray(pidRaw) ? pidRaw : pidRaw ? [pidRaw] : [];
  const doiEntry = pidArr.find(
    (p) =>
      typeof p === 'object' &&
      p !== null &&
      String((p as { '@classid'?: string })['@classid'] || '').toLowerCase() === 'doi'
  );
  const doi = normalizeDoi(unwrapOpenAireText(doiEntry));

  const accessRight = (entity.bestaccessright as { '@classid'?: string } | undefined)?.['@classid'];
  const isOa = String(accessRight || '').toUpperCase() === 'OPEN';

  const children = entity.children as { instance?: unknown } | undefined;
  const instanceRaw = children?.instance;
  const instances = Array.isArray(instanceRaw)
    ? instanceRaw
    : instanceRaw
      ? [instanceRaw]
      : [];
  let webUrl: string | null = null;
  for (const inst of instances) {
    if (!inst || typeof inst !== 'object') continue;
    const wr = (inst as { webresource?: unknown }).webresource;
    const wrArr = Array.isArray(wr) ? wr : wr ? [wr] : [];
    for (const r of wrArr) {
      const candidate = unwrapOpenAireText((r as { url?: unknown })?.url);
      if (candidate) {
        webUrl = candidate;
        break;
      }
    }
    if (webUrl) break;
  }

  const venue =
    unwrapOpenAireText(entity.journal) ||
    unwrapOpenAireText(entity.publisher) ||
    unwrapOpenAireText(entity.source) ||
    'OpenAIRE Research Graph';

  return {
    id: doi ? `oaire-${doi}` : `oaire-${Math.random().toString(36).slice(2)}`,
    title,
    authors: authors.length ? authors : ['OpenAIRE Contributor'],
    venue,
    year: extractYear(unwrapOpenAireText(entity.dateofacceptance)),
    citations: 0,
    doi,
    isOa,
    pdfUrl: webUrl || (doi ? `https://doi.org/${doi}` : null),
    sources: ['OpenAIRE'],
    abstract:
      stripHtml(unwrapOpenAireText(entity.description)) ||
      'Open scholarly publication indexed in the OpenAIRE Research Graph.'
  };
}

export function mapWorldBankDoc(doc: Record<string, unknown>): Paper | null {
  if (!doc || !doc.id) return null;
  const docna = doc.docna as Record<string, { docna?: string }> | undefined;
  const title = stripHtml(doc.display_title || docna?.['0']?.docna);
  if (!title) return null;

  const rawAuthors = (doc.authors as Record<string, { author?: string }> | undefined) || {};
  const authors = Object.values(rawAuthors)
    .map((a) => a?.author?.trim())
    .filter((name): name is string => Boolean(name))
    .slice(0, 6);

  const abstractsObj = doc.abstracts as { 'cdata!'?: string } | string | undefined;
  const abstractRaw =
    typeof abstractsObj === 'object' && abstractsObj !== null
      ? abstractsObj['cdata!']
      : abstractsObj;

  const pdfUrl =
    (doc.pdfurl as string | undefined) || (doc.url as string | undefined) || null;
  const venueParts = [doc.docty, doc.count].filter(Boolean).map(String);

  return {
    id: `wb-${String(doc.id)}`,
    title,
    authors: authors.length ? authors : ['World Bank Group'],
    venue: venueParts.length ? venueParts.join(' · ') : 'World Bank Documents & Reports',
    year: extractYear(doc.docdt),
    citations: 0,
    doi: null,
    isOa: Boolean(pdfUrl),
    pdfUrl,
    sources: ['World Bank'],
    abstract:
      stripHtml(abstractRaw) ||
      'Technical report, policy evaluation, or working paper from World Bank Documents & Reports.'
  };
}

export function mapWhoIrisItem(obj: Record<string, unknown>): Paper | null {
  const embedded = obj._embedded as { indexableObject?: Record<string, unknown> } | undefined;
  const idxObj = embedded?.indexableObject || obj;
  const meta =
    (idxObj.metadata as Record<string, Array<{ value?: string }>> | undefined) || {};

  const firstMeta = (key: string): string => meta[key]?.[0]?.value?.trim() || '';

  const title = stripHtml(firstMeta('dc.title') || (idxObj.name as string | undefined));
  if (!title) return null;

  const authors = (meta['dc.contributor.author'] || [])
    .map((a) => a.value?.trim())
    .filter((name): name is string => Boolean(name))
    .slice(0, 6);

  const doi = normalizeDoi(firstMeta('dc.identifier.doi'));
  const handle = idxObj.handle ? String(idxObj.handle) : '';
  const handleUrl =
    firstMeta('dc.identifier.uri') ||
    (handle ? `https://iris.who.int/handle/${handle}` : null);

  return {
    id: `who-${String(idxObj.uuid || handle || Math.random().toString(36).slice(2))}`,
    title,
    authors: authors.length ? authors : ['World Health Organization'],
    venue:
      firstMeta('dc.relation.ispartofjournal') ||
      firstMeta('dc.publisher') ||
      'WHO IRIS Institutional Repository',
    year: extractYear(firstMeta('dc.date.issued')),
    citations: 0,
    doi,
    isOa: Boolean(handleUrl),
    pdfUrl: handleUrl || (doi ? `https://doi.org/${doi}` : null),
    sources: ['WHO IRIS'],
    abstract:
      stripHtml(firstMeta('dc.description.abstract')) ||
      'Public health & WASH technical publication from the World Health Organization IRIS repository.'
  };
}
