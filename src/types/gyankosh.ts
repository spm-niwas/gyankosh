export type ActiveTab = 'home' | 'results' | 'researchers' | 'drive' | 'brief' | 'faculty';

export type ResultsSubTab = 'ALL' | 'PAPERS' | 'RESEARCHERS';

export type SortOption = 'RELEVANCE' | 'CITATIONS' | 'YEAR_DESC';

export type CitationStyle = 'APA' | 'MLA' | 'Chicago' | 'Harvard' | 'IEEE' | 'BibTeX';

export type RepoKey =
  | 'openalex'
  | 'crossref'
  | 'semanticscholar'
  | 'europepmc'
  | 'pubmed'
  | 'doaj'
  | 'core'
  | 'datacite'
  | 'openaire'
  | 'worldbank'
  | 'whoiris'
  | 'orcid';

export type SelectedRepos = Record<RepoKey, boolean>;

export interface Paper {
  id: string;
  openAlexId?: string | null;
  type?: 'external' | 'internal';
  title: string;
  authors: string[];
  venue: string;
  year: number | null;
  citations: number;
  doi?: string | null;
  isOa: boolean;
  pdfUrl?: string | null;
  sources: string[];
  abstract: string;
}

export interface DriveDoc {
  id: string;
  type: 'internal';
  category: string;
  state: string;
  title: string;
  code: string;
  year: number;
  authors: string[];
  venue: string;
  driveFolder: string;
  driveUrl?: string;
  fileSize: string;
  lastSynced: string;
  abstract: string;
  keyParameters: string[];
}

export type ReadingListItem = Paper | DriveDoc;

export interface CustomReadingList {
  id: string;
  name: string;
  description: string;
  items: ReadingListItem[];
}

export interface OrcidMatch {
  id: string;
  name: string;
  orcid: string;
  affiliation: string;
  worksCount: number;
  hIndex: number;
}

export interface ResearcherProfile {
  name: string;
  orcid: string;
  affiliation: string;
  worksCount: number;
  citedByCount: number;
  hIndex: number;
  bio: string;
}

export interface AuthUser {
  loggedIn: boolean;
  name: string;
  email: string;
  avatarUrl: string;
  role: string;
}

export interface GeneratedBrief {
  format: string;
  refNo: string;
  date: string;
  audience: string;
  focusQuestion: string;
  internalSources: DriveDoc[];
  externalSources: Paper[];
  allSources: ReadingListItem[];
}

export interface ResultsSnapshot {
  query: string;
  papers: Paper[];
  orcidMatches: OrcidMatch[];
  repoStatuses?: RepoSearchStatus[];
  resultsTab: ResultsSubTab;
  yearFilter: string;
  oaOnly: boolean;
  sourceFilter: string;
  sortBy: SortOption;
}

export interface ToastMessage {
  message: string;
  type: 'info' | 'success' | 'error';
}

export interface RegistrationDetails {
  name: string;
  mobile: string;
  email: string;
  govtType: string;
  stateUt: string;
  designation: string;
  organisation: string;
}

export type BooleanOperator = 'AND' | 'OR';

export interface SearchQueryOptions {
  exactPhrase: boolean;
  booleanMode: BooleanOperator;
}

export interface ParsedSearchQuery {
  raw: string;
  cleanText: string;
  author?: string;
  doi?: string | null;
  yearMin?: number;
  yearMax?: number;
  exactPhrase: boolean;
  booleanMode: BooleanOperator;
}

export type RepoStatusState = 'idle' | 'loading' | 'done' | 'empty' | 'rate-limited' | 'error';

export interface RepoSearchStatus {
  repoId: RepoKey;
  label: string;
  state: RepoStatusState;
  count: number;
  totalAvailable?: number | null;
  hasMore?: boolean;
}

export interface SourceBundle {
  id: string;
  label: string;
  description: string;
  repos: RepoKey[];
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  exactPhrase: boolean;
  booleanMode: BooleanOperator;
  resultCount: number;
  timestamp: number;
  isAlert: boolean;
  lastCheckedTimestamp: number;
  latestPaperIds: string[];
  newCount: number;
}

