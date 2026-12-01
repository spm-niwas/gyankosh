import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBriefMarkdown,
  buildStructuredBrief,
  canLoadMorePapers,
  capitalizeNameWords,
  computeRawPaperCount,
  computeRelevanceScore,
  countWords,
  filterAndSortPapers,
  filterOrcidMatches,
  formatCitation,
  formatIndianMobile,
  formatRepoStatusBadge,
  getLoadMoreTargets,
  isValidGoogleEmail,
  isValidIndianMobile,
  limitToMaxWords,
  mergePaperRecord,
  normalizeDoi,
  reconstructOpenAlexAbstract,
  resolvePaperUrl
} from './researchUtils';
import type { Paper, RepoSearchStatus } from '../types/gyankosh';
import { INITIAL_DRIVE_DOCS } from '../data/initialData';
import {
  mapCoreItem,
  mapDataCiteItem,
  mapDoajItem,
  mapEuropePmcItem,
  mapOpenAireItem,
  mapPubMedSummary,
  mapWhoIrisItem,
  mapWorldBankDoc
} from './researchMappers';
import {
  buildCrossrefExtraParams,
  buildEngineQuery,
  buildOpenAlexExtraParams,
  countNewPapersSince,
  matchesParsedOperators,
  parseSearchQuery
} from './queryParser';

test('normalizeDoi strips protocol and lowercases', () => {
  assert.equal(normalizeDoi('https://doi.org/10.1016/J.WatRes.2024.1'), '10.1016/j.watres.2024.1');
  assert.equal(normalizeDoi('http://dx.doi.org/10.1234/ABC'), '10.1234/abc');
  assert.equal(normalizeDoi(''), null);
  assert.equal(normalizeDoi(null), null);
});

test('reconstructOpenAlexAbstract restores word order from inverted index', () => {
  const abstract = reconstructOpenAlexAbstract({
    Faecal: [0],
    sludge: [1],
    management: [2],
    in: [3],
    India: [4]
  });
  assert.equal(abstract, 'Faecal sludge management in India');
  assert.equal(reconstructOpenAlexAbstract(null), '');
});

test('mergePaperRecord deduplicates by normalized DOI and preserves richer fields', () => {
  const map = new Map<string, Paper>();
  mergePaperRecord(map, {
    id: 'oa-1',
    openAlexId: 'W123',
    title: 'Rural Greywater Treatment',
    authors: ['A. Sharma'],
    venue: 'Water Research',
    year: 2024,
    citations: 12,
    doi: '10.1016/j.watres.2024.1',
    isOa: false,
    pdfUrl: null,
    sources: ['OpenAlex'],
    abstract: 'Short abstract.'
  });
  mergePaperRecord(map, {
    id: 'cr-10.1016/j.watres.2024.1',
    title: 'Rural Greywater Treatment',
    authors: ['A. Sharma'],
    venue: 'Water Research',
    year: 2024,
    citations: 18,
    doi: '10.1016/j.watres.2024.1',
    isOa: true,
    pdfUrl: 'https://example.org/paper.pdf',
    sources: ['Crossref'],
    abstract: 'This is a much fuller and more descriptive abstract from Crossref.'
  });

  assert.equal(map.size, 1);
  const merged = map.get('doi:10.1016/j.watres.2024.1');
  assert.ok(merged);
  assert.deepEqual(merged.sources, ['OpenAlex', 'Crossref']);
  assert.equal(merged.citations, 18);
  assert.equal(merged.isOa, true);
  assert.equal(merged.pdfUrl, 'https://example.org/paper.pdf');
  assert.match(merged.abstract, /much fuller/);
});

test('computeRelevanceScore prioritizes exact title matches', () => {
  const exactPaper: Paper = {
    id: '1',
    title: 'Faecal Sludge Management India Field Assessment',
    authors: ['R. Verma'],
    venue: 'Journal of WASH',
    year: 2025,
    citations: 5,
    isOa: true,
    sources: ['OpenAlex'],
    abstract: 'Study of faecal sludge management in rural India.'
  };
  const weakPaper: Paper = {
    id: '2',
    title: 'Municipal Storm Drainage Modeling',
    authors: ['J. Doe'],
    venue: 'Urban Hydrology',
    year: 2020,
    citations: 100,
    isOa: false,
    sources: ['Crossref'],
    abstract: 'General urban runoff study.'
  };

  assert.ok(
    computeRelevanceScore(exactPaper, 'Faecal Sludge Management India') >
      computeRelevanceScore(weakPaper, 'Faecal Sludge Management India')
  );
});

test('filterAndSortPapers handles OA filter, source filter, year slider, and sorting', () => {
  const sample: Paper[] = [
    {
      id: 'p1',
      title: 'Arsenic Removal',
      authors: ['Ashok Gadgil'],
      venue: 'Env Sci',
      year: 2018,
      citations: 120,
      isOa: true,
      sources: ['OpenAlex'],
      abstract: 'Arsenic remediation.'
    },
    {
      id: 'p2',
      title: 'Rural Sanitation',
      authors: ['Ligy Philip'],
      venue: 'Water Sci',
      year: 2025,
      citations: 15,
      isOa: false,
      sources: ['Crossref'],
      abstract: 'Sanitation.'
    }
  ];

  const oaFiltered = filterAndSortPapers(sample, {
    query: 'Arsenic',
    availableYearsCount: 2,
    minAvailableYear: 2018,
    maxAvailableYear: 2025,
    yearRange: null,
    yearFilter: 'ALL',
    oaOnly: true,
    sourceFilter: 'ALL',
    sortBy: 'RELEVANCE'
  });
  assert.equal(oaFiltered.length, 1);
  assert.equal(oaFiltered[0].id, 'p1');

  const newestSorted = filterAndSortPapers(sample, {
    query: 'Water',
    availableYearsCount: 2,
    minAvailableYear: 2018,
    maxAvailableYear: 2025,
    yearRange: null,
    yearFilter: 'ALL',
    oaOnly: false,
    sourceFilter: 'ALL',
    sortBy: 'YEAR_DESC'
  });
  assert.equal(newestSorted[0].id, 'p2');
});

test('formatCitation produces valid APA, IEEE, and BibTeX strings', () => {
  const paper: Paper = {
    id: 'p1',
    title: 'Safe Drinking Water Technologies',
    authors: ['Ashok Gadgil', 'Ligy Philip'],
    venue: 'Water Research',
    year: 2024,
    citations: 40,
    doi: '10.1016/j.watres.2024.1',
    isOa: true,
    sources: ['OpenAlex'],
    abstract: 'Overview.'
  };

  assert.match(formatCitation(paper, 'APA'), /Gadgil, A\., & Philip, L\. \(2024\)\./);
  assert.match(formatCitation(paper, 'IEEE'), /A\. Gadgil and L\. Philip, "Safe Drinking Water Technologies,"/);
  assert.match(formatCitation(paper, 'BibTeX'), /@article\{Gadgil2024,/);
});

test('buildStructuredBrief and buildBriefMarkdown separate internal and external sources', () => {
  const brief = buildStructuredBrief([INITIAL_DRIVE_DOCS[0]]);
  assert.equal(brief.internalSources.length, 1);
  assert.equal(brief.externalSources.length, 0);
  const md = buildBriefMarkdown(brief);
  assert.match(md, /SPM-NIWAS Technical & Policy Brief/);
  assert.match(md, /SOP for Rural Greywater Management/);
});

test('word limits, mobile formatting, and Google email validation work accurately', () => {
  assert.equal(countWords('one two three'), 3);
  assert.equal(limitToMaxWords('one two three four', 2), 'one two');
  assert.equal(capitalizeNameWords('ramesh kumar sharma'), 'Ramesh Kumar Sharma');
  assert.equal(formatIndianMobile('9876543210'), '98765 43210');
  assert.equal(isValidIndianMobile('98765 43210'), true);
  assert.equal(isValidIndianMobile('12345 67890'), false);
  assert.equal(isValidGoogleEmail('officer@gmail.com'), true);
  assert.equal(isValidGoogleEmail('director@spmniwas.in'), true);
  assert.equal(isValidGoogleEmail('user@yahoo.com'), false);
});

test('mappers transform Europe PMC, PubMed, DOAJ, CORE, DataCite, OpenAIRE, World Bank, and WHO IRIS payloads', () => {
  const epmc = mapEuropePmcItem({
    id: '39001',
    doi: '10.1000/epmc',
    title: 'Rural Sanitation in <i>India</i>',
    authorString: 'Sharma R, Verma A.',
    journalTitle: 'BMC Public Health',
    pubYear: '2024',
    citedByCount: 14,
    isOpenAccess: 'Y',
    pmcid: 'PMC12345'
  });
  assert.equal(epmc.sources[0], 'Europe PMC');
  assert.equal(epmc.title, 'Rural Sanitation in India');
  assert.deepEqual(epmc.authors, ['Sharma R', 'Verma A']);
  assert.equal(epmc.isOa, true);
  assert.equal(epmc.year, 2024);

  const pmid = mapPubMedSummary('4123456', {
    title: 'Fecal sludge safety.',
    authors: [{ name: 'Philip L' }],
    fulljournalname: 'Water & Health',
    pubdate: '2023 Nov',
    articleids: [
      { idtype: 'doi', value: '10.1016/j.wat.2023.1' },
      { idtype: 'pmc', value: 'PMC998877' }
    ]
  });
  assert.ok(pmid);
  assert.equal(pmid.sources[0], 'PubMed');
  assert.equal(pmid.year, 2023);
  assert.equal(pmid.isOa, true);

  const doaj = mapDoajItem({
    id: 'doaj-1',
    bibjson: {
      title: 'Greywater Reuse',
      author: [{ name: 'K. Nair' }],
      journal: { title: 'Sustainability' },
      year: '2025',
      identifier: [{ type: 'doi', id: '10.3390/su2025' }],
      link: [{ type: 'fulltext', url: 'https://doaj.org/fulltext.pdf' }]
    }
  });
  assert.ok(doaj);
  assert.equal(doaj.sources[0], 'DOAJ');
  assert.equal(doaj.isOa, true);
  assert.equal(doaj.pdfUrl, 'https://doaj.org/fulltext.pdf');

  const core = mapCoreItem({
    id: 555,
    title: 'Rural Water Tariffs',
    authors: [{ name: 'A. Bose' }],
    yearPublished: 2022,
    doi: '10.5281/zenodo.555',
    downloadUrl: 'https://core.ac.uk/download/pdf/555.pdf',
    publisher: 'IIT Press'
  });
  assert.ok(core);
  assert.equal(core.sources[0], 'CORE');
  assert.equal(core.isOa, true);

  const dc = mapDataCiteItem({
    id: '10.5281/zenodo.777',
    attributes: {
      doi: '10.5281/zenodo.777',
      titles: [{ title: 'District Water Quality Dataset' }],
      creators: [{ givenName: 'Meera', familyName: 'Rao' }],
      publicationYear: 2024,
      publisher: 'Zenodo',
      url: 'https://zenodo.org/records/777'
    }
  });
  assert.ok(dc);
  assert.equal(dc.sources[0], 'DataCite');
  assert.deepEqual(dc.authors, ['Meera Rao']);

  const oaire = mapOpenAireItem({
    metadata: {
      'oaf:entity': {
        'oaf:result': {
          title: [{ $: 'Solar Piped Water Assessment', '@classid': 'main title' }],
          creator: { $: 'R. Gupta' },
          dateofacceptance: { $: '2024-06-15' },
          publisher: { $: 'Elsevier' },
          pid: { $: '10.1016/j.sol.2024', '@classid': 'doi' },
          bestaccessright: { '@classid': 'OPEN' }
        }
      }
    }
  });
  assert.ok(oaire);
  assert.equal(oaire.sources[0], 'OpenAIRE');
  assert.equal(oaire.isOa, true);
  assert.equal(oaire.doi, '10.1016/j.sol.2024');

  const wb = mapWorldBankDoc({
    id: 'D999',
    display_title: 'Swachh Bharat Impact Review',
    authors: { '0': { author: 'World Bank Water GP' } },
    docdt: '2023-05-01T00:00:00Z',
    docty: 'Working Paper',
    count: 'India',
    pdfurl: 'https://documents.worldbank.org/d999.pdf'
  });
  assert.ok(wb);
  assert.equal(wb.sources[0], 'World Bank');
  assert.equal(wb.year, 2023);
  assert.equal(wb.isOa, true);

  const who = mapWhoIrisItem({
    _embedded: {
      indexableObject: {
        uuid: 'who-1',
        handle: '10665/378324',
        metadata: {
          'dc.title': [{ value: 'Guidelines on Sanitation and Health' }],
          'dc.contributor.author': [{ value: 'WHO' }],
          'dc.date.issued': [{ value: '2024' }],
          'dc.identifier.uri': [{ value: 'https://iris.who.int/handle/10665/378324' }]
        }
      }
    }
  });
  assert.ok(who);
  assert.equal(who.sources[0], 'WHO IRIS');
  assert.equal(who.isOa, true);

  const filteredWb = filterAndSortPapers([epmc, wb, who], {
    query: 'sanitation',
    availableYearsCount: 2,
    minAvailableYear: 2023,
    maxAvailableYear: 2024,
    yearRange: null,
    yearFilter: 'ALL',
    oaOnly: false,
    sourceFilter: 'World Bank',
    sortBy: 'RELEVANCE'
  });
  assert.equal(filteredWb.length, 1);
  assert.equal(filteredWb[0].id, 'wb-D999');
});

test('queryParser extracts author, doi, year range, exact phrase, and boolean operators', () => {
  const parsed = parseSearchQuery('author:"Ashok Gadgil" arsenic groundwater 2020..2025', {
    exactPhrase: false,
    booleanMode: 'AND'
  });
  assert.equal(parsed.author, 'Ashok Gadgil');
  assert.equal(parsed.yearMin, 2020);
  assert.equal(parsed.yearMax, 2025);
  assert.equal(parsed.cleanText, 'arsenic groundwater');

  assert.equal(
    buildEngineQuery(parsed, 'europepmc'),
    'arsenic AND groundwater AND AUTH:"Ashok Gadgil" AND PUB_YEAR:[2020 TO 2025]'
  );
  assert.equal(
    buildEngineQuery(parsed, 'pubmed'),
    'arsenic AND groundwater AND "Ashok Gadgil"[Author] AND 2020:2025[Date - Publication]'
  );
  assert.match(buildOpenAlexExtraParams(parsed), /publication_year%3A2020-2025/);
  assert.match(buildCrossrefExtraParams(parsed), /query\.author=Ashok%20Gadgil/);

  const doiParsed = parseSearchQuery('doi:https://doi.org/10.1016/J.WatRes.2024.1');
  assert.equal(doiParsed.doi, '10.1016/j.watres.2024.1');
  assert.equal(buildEngineQuery(doiParsed, 'doaj'), 'doi:"10.1016/j.watres.2024.1"');

  const orParsed = parseSearchQuery('greywater sanitation', { booleanMode: 'OR' });
  assert.equal(buildEngineQuery(orParsed, 'europepmc'), 'greywater OR sanitation');

  const phraseParsed = parseSearchQuery('"faecal sludge management"');
  assert.equal(phraseParsed.exactPhrase, true);
  assert.equal(phraseParsed.cleanText, 'faecal sludge management');

  const matchingPaper: Paper = {
    id: 'p-match',
    title: 'Arsenic removal in groundwater',
    authors: ['Ashok Gadgil', 'S. Roy'],
    venue: 'Water Research',
    year: 2023,
    citations: 10,
    doi: '10.1016/j.watres.2023.9',
    isOa: true,
    sources: ['OpenAlex'],
    abstract: 'Field assessment of arsenic groundwater remediation.'
  };
  const wrongYearPaper: Paper = { ...matchingPaper, id: 'p-old', year: 2015 };
  const wrongAuthorPaper: Paper = { ...matchingPaper, id: 'p-auth', authors: ['J. Doe'] };

  assert.equal(matchesParsedOperators(matchingPaper, parsed), true);
  assert.equal(matchesParsedOperators(wrongYearPaper, parsed), false);
  assert.equal(matchesParsedOperators(wrongAuthorPaper, parsed), false);
});

test('countNewPapersSince detects newly discovered papers for saved alerts', () => {
  const prev = ['doi:10.1000/1', 'wb-D100'];
  const latest: Array<Pick<Paper, 'id' | 'doi'>> = [
    { id: 'cr-10.1000/1', doi: '10.1000/1' },
    { id: 'wb-D100', doi: null },
    { id: 'cr-10.1000/2', doi: '10.1000/2' },
    { id: 'wb-D200', doi: null }
  ];
  assert.equal(countNewPapersSince(latest, prev), 2);
});

test('filterOrcidMatches filters by researcher name, affiliation, or ORCID iD', () => {
  const sample = [
    {
      id: 'r1',
      name: 'Ashok Gadgil',
      orcid: '0000-0002-7523-3250',
      affiliation: 'UC Berkeley',
      worksCount: 180,
      hIndex: 52
    },
    {
      id: 'r2',
      name: 'Ligy Philip',
      orcid: '0000-0001-1234-5678',
      affiliation: 'IIT Madras',
      worksCount: 140,
      hIndex: 44
    }
  ];
  assert.equal(filterOrcidMatches(sample, '').length, 2);
  assert.deepEqual(
    filterOrcidMatches(sample, 'madras').map((r) => r.id),
    ['r2']
  );
  assert.deepEqual(
    filterOrcidMatches(sample, '0000-0002-7523').map((r) => r.id),
    ['r1']
  );
});

test('resolvePaperUrl resolves pdfUrl, DOI, OpenAlex ID, or fallback search URL', () => {
  assert.equal(
    resolvePaperUrl({
      title: 'T1',
      pdfUrl: 'https://example.org/p.pdf',
      doi: '10.1/x',
      openAlexId: 'W1'
    }),
    'https://example.org/p.pdf'
  );
  assert.equal(
    resolvePaperUrl({
      title: 'T2',
      pdfUrl: null,
      doi: '10.1016/j.watres.2024.1',
      openAlexId: 'W2'
    }),
    'https://doi.org/10.1016/j.watres.2024.1'
  );
  assert.equal(
    resolvePaperUrl({
      title: 'T3',
      pdfUrl: null,
      doi: null,
      openAlexId: 'W123456'
    }),
    'https://openalex.org/W123456'
  );
  assert.match(
    resolvePaperUrl({
      title: 'Faecal Sludge Management',
      pdfUrl: null,
      doi: null,
      openAlexId: null
    }),
    /Faecal%20Sludge%20Management/
  );
});

test('computeRawPaperCount excludes ORCID researchers and sums paper engine counts', () => {
  const statuses: RepoSearchStatus[] = [
    { repoId: 'openalex', label: 'OpenAlex', state: 'done', count: 100, totalAvailable: 4820, hasMore: true },
    { repoId: 'crossref', label: 'Crossref', state: 'done', count: 100, totalAvailable: 1200, hasMore: true },
    { repoId: 'core', label: 'CORE', state: 'rate-limited', count: 0, hasMore: false },
    { repoId: 'orcid', label: 'ORCID Researchers', state: 'done', count: 25, totalAvailable: 90, hasMore: true }
  ];
  assert.equal(computeRawPaperCount(statuses), 200);
});

test('canLoadMorePapers and getLoadMoreTargets respect sourceFilter and rate-limits', () => {
  const statuses: RepoSearchStatus[] = [
    { repoId: 'openalex', label: 'OpenAlex', state: 'done', count: 100, totalAvailable: 4820, hasMore: true },
    { repoId: 'pubmed', label: 'PubMed', state: 'done', count: 12, totalAvailable: 12, hasMore: false },
    { repoId: 'core', label: 'CORE', state: 'rate-limited', count: 25, hasMore: true },
    { repoId: 'orcid', label: 'ORCID Researchers', state: 'done', count: 25, hasMore: true }
  ];
  assert.equal(canLoadMorePapers(statuses, 'ALL'), true);
  assert.deepEqual(
    getLoadMoreTargets(statuses, 'ALL').map((s) => s.repoId),
    ['openalex']
  );
  assert.equal(canLoadMorePapers(statuses, 'PubMed'), false);
  assert.equal(canLoadMorePapers(statuses, 'OpenAlex'), true);
});

test('formatRepoStatusBadge formats total hits, quota, and ORCID labels cleanly', () => {
  assert.equal(
    formatRepoStatusBadge({
      repoId: 'openalex',
      label: 'OpenAlex',
      state: 'done',
      count: 100,
      totalAvailable: 4820,
      hasMore: true
    }),
    'OpenAlex (100 of 4,820)'
  );
  assert.equal(
    formatRepoStatusBadge({
      repoId: 'pubmed',
      label: 'PubMed',
      state: 'done',
      count: 18,
      totalAvailable: 18,
      hasMore: false
    }),
    'PubMed (18)'
  );
  assert.equal(
    formatRepoStatusBadge({
      repoId: 'core',
      label: 'CORE',
      state: 'rate-limited',
      count: 25
    }),
    'CORE (25 · Quota)'
  );
  assert.equal(
    formatRepoStatusBadge({
      repoId: 'orcid',
      label: 'ORCID Researchers',
      state: 'done',
      count: 35,
      totalAvailable: 210
    }),
    'ORCID Researchers: 35 of 210'
  );
});




