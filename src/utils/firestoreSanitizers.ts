import type {
  DriveDoc,
  Paper,
  ReadingListItem,
  RegistrationDetails,
  SearchHistoryItem
} from '../types/gyankosh';

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ITEM_ID_MAX: 200,
  USER_NAME_MAX: 120,
  EMAIL_MAX: 200,
  AVATAR_URL_MAX: 500,
  ROLE_MAX: 40,
  TITLE_MAX: 600,
  VENUE_MAX: 300,
  DOI_MAX: 200,
  PDF_URL_MAX: 1000,
  ABSTRACT_MAX: 5000,
  CATEGORY_MAX: 120,
  STATE_MAX: 80,
  CODE_MAX: 120,
  DRIVE_FOLDER_MAX: 300,
  DRIVE_URL_MAX: 500,
  FILE_SIZE_MAX: 80,
  LAST_SYNCED_MAX: 120,
  LIST_NAME_MAX: 160,
  LIST_DESC_MAX: 600,
  QUERY_MAX: 300,
  DESIGNATION_MAX: 120,
  ORGANISATION_MAX: 200,
  AUTHORS_MAX: 25,
  AUTHOR_NAME_MAX: 120,
  SOURCES_MAX: 15,
  KEY_PARAMS_MAX: 20,
  PAPER_IDS_MAX: 100
} as const;

function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function clampString(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value : value == null ? '' : String(value);
  const trimmed = str.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function clampStringArray(
  values: unknown,
  maxItems: number,
  maxItemLen = 180
): string[] {
  if (!Array.isArray(values)) return [];
  const out: string[] = [];
  for (const entry of values) {
    const clean = clampString(entry, maxItemLen);
    if (clean) out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function clampInt(value: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const truncated = Math.trunc(n);
  if (truncated < min) return min;
  if (truncated > max) return max;
  return truncated;
}

export function toSafeFirestoreId(rawId: string, prefix = 'doc'): string {
  const input = String(rawId || '').trim();
  const normalized = input
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (
    normalized &&
    normalized === input &&
    normalized.length <= BLUEPRINT_LIMITS.ID_MAX &&
    /^[a-zA-Z0-9_-]+$/.test(normalized)
  ) {
    return normalized;
  }
  const hash = fnv1aHash(`${prefix}:${input}`);
  const stem = (normalized || prefix).slice(0, 100);
  const combined = `${stem}_${hash}`;
  return combined.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export interface SanitizedSavedItemPayload {
  id: string;
  ownerId: string;
  listId?: string;
  itemId: string;
  itemType: 'external' | 'internal';
  title: string;
  authors: string[];
  venue: string;
  year: number;
  citations: number;
  doi: string;
  isOa: boolean;
  pdfUrl: string;
  sources: string[];
  abstract: string;
  category: string;
  state: string;
  code: string;
  driveFolder: string;
  driveUrl: string;
  fileSize: string;
  lastSynced: string;
  keyParameters: string[];
}

export function sanitizeSavedItemPayload(
  item: ReadingListItem,
  ownerId: string,
  safeDocId?: string,
  listId?: string
): SanitizedSavedItemPayload {
  const docId = safeDocId ? toSafeFirestoreId(safeDocId, 'item') : toSafeFirestoreId(item.id, 'item');
  const isInternal = item.type === 'internal';
  const drive = isInternal ? (item as DriveDoc) : null;
  const paper = !isInternal ? (item as Paper) : null;

  const base: SanitizedSavedItemPayload = {
    id: docId,
    ownerId: toSafeFirestoreId(ownerId, 'uid'),
    itemId: clampString(item.id, BLUEPRINT_LIMITS.ITEM_ID_MAX, docId),
    itemType: isInternal ? 'internal' : 'external',
    title: clampString(item.title, BLUEPRINT_LIMITS.TITLE_MAX, 'Untitled Resource'),
    authors: clampStringArray(item.authors, BLUEPRINT_LIMITS.AUTHORS_MAX, BLUEPRINT_LIMITS.AUTHOR_NAME_MAX),
    venue: clampString(item.venue, BLUEPRINT_LIMITS.VENUE_MAX, ''),
    year: item.year ? clampInt(item.year, 1000, 2100, 0) : 0,
    citations: clampInt(paper?.citations ?? 0, 0, 10_000_000, 0),
    doi: clampString(paper?.doi ?? '', BLUEPRINT_LIMITS.DOI_MAX, ''),
    isOa: Boolean(paper?.isOa),
    pdfUrl: clampString(paper?.pdfUrl ?? '', BLUEPRINT_LIMITS.PDF_URL_MAX, ''),
    sources: clampStringArray(paper?.sources ?? [], BLUEPRINT_LIMITS.SOURCES_MAX, 80),
    abstract: clampString(item.abstract, BLUEPRINT_LIMITS.ABSTRACT_MAX, ''),
    category: clampString(drive?.category ?? '', BLUEPRINT_LIMITS.CATEGORY_MAX, ''),
    state: clampString(drive?.state ?? '', BLUEPRINT_LIMITS.STATE_MAX, ''),
    code: clampString(drive?.code ?? '', BLUEPRINT_LIMITS.CODE_MAX, ''),
    driveFolder: clampString(drive?.driveFolder ?? '', BLUEPRINT_LIMITS.DRIVE_FOLDER_MAX, ''),
    driveUrl: clampString(drive?.driveUrl ?? '', BLUEPRINT_LIMITS.DRIVE_URL_MAX, ''),
    fileSize: clampString(drive?.fileSize ?? '', BLUEPRINT_LIMITS.FILE_SIZE_MAX, ''),
    lastSynced: clampString(drive?.lastSynced ?? '', BLUEPRINT_LIMITS.LAST_SYNCED_MAX, ''),
    keyParameters: clampStringArray(drive?.keyParameters ?? [], BLUEPRINT_LIMITS.KEY_PARAMS_MAX, 300)
  };

  if (listId) {
    base.listId = toSafeFirestoreId(listId, 'list');
  }

  return base;
}

export function deserializeSavedItem(data: Record<string, unknown>): ReadingListItem {
  const itemType = data.itemType === 'internal' ? 'internal' : 'external';
  const originalId = clampString(data.itemId || data.id, BLUEPRINT_LIMITS.ITEM_ID_MAX, 'item');
  const yearNum = clampInt(data.year, 0, 2100, 0);

  if (itemType === 'internal') {
    const driveDoc: DriveDoc = {
      id: originalId,
      type: 'internal',
      category: clampString(data.category, BLUEPRINT_LIMITS.CATEGORY_MAX, 'SOPs & Guidelines'),
      state: clampString(data.state, BLUEPRINT_LIMITS.STATE_MAX, 'National'),
      title: clampString(data.title, BLUEPRINT_LIMITS.TITLE_MAX, 'Untitled Document'),
      code: clampString(data.code, BLUEPRINT_LIMITS.CODE_MAX, ''),
      year: yearNum > 0 ? yearNum : new Date().getFullYear(),
      authors: clampStringArray(data.authors, BLUEPRINT_LIMITS.AUTHORS_MAX, BLUEPRINT_LIMITS.AUTHOR_NAME_MAX),
      venue: clampString(data.venue, BLUEPRINT_LIMITS.VENUE_MAX, 'SPM-NIWAS Repository'),
      driveFolder: clampString(data.driveFolder, BLUEPRINT_LIMITS.DRIVE_FOLDER_MAX, ''),
      driveUrl: clampString(data.driveUrl, BLUEPRINT_LIMITS.DRIVE_URL_MAX, '') || undefined,
      fileSize: clampString(data.fileSize, BLUEPRINT_LIMITS.FILE_SIZE_MAX, ''),
      lastSynced: clampString(data.lastSynced, BLUEPRINT_LIMITS.LAST_SYNCED_MAX, ''),
      abstract: clampString(data.abstract, BLUEPRINT_LIMITS.ABSTRACT_MAX, ''),
      keyParameters: clampStringArray(data.keyParameters, BLUEPRINT_LIMITS.KEY_PARAMS_MAX, 300)
    };
    return driveDoc;
  }

  const paper: Paper = {
    id: originalId,
    type: 'external',
    title: clampString(data.title, BLUEPRINT_LIMITS.TITLE_MAX, 'Untitled Paper'),
    authors: clampStringArray(data.authors, BLUEPRINT_LIMITS.AUTHORS_MAX, BLUEPRINT_LIMITS.AUTHOR_NAME_MAX),
    venue: clampString(data.venue, BLUEPRINT_LIMITS.VENUE_MAX, 'Scholarly Repository'),
    year: yearNum > 0 ? yearNum : null,
    citations: clampInt(data.citations, 0, 10_000_000, 0),
    doi: clampString(data.doi, BLUEPRINT_LIMITS.DOI_MAX, '') || null,
    isOa: Boolean(data.isOa),
    pdfUrl: clampString(data.pdfUrl, BLUEPRINT_LIMITS.PDF_URL_MAX, '') || null,
    sources: clampStringArray(data.sources, BLUEPRINT_LIMITS.SOURCES_MAX, 80),
    abstract: clampString(data.abstract, BLUEPRINT_LIMITS.ABSTRACT_MAX, '')
  };
  return paper;
}

export function sanitizeCustomListPayload(
  list: { id: string; name: string; description: string },
  ownerId: string
) {
  return {
    id: toSafeFirestoreId(list.id, 'list'),
    ownerId: toSafeFirestoreId(ownerId, 'uid'),
    name: clampString(list.name, BLUEPRINT_LIMITS.LIST_NAME_MAX, 'Reading List'),
    description: clampString(list.description, BLUEPRINT_LIMITS.LIST_DESC_MAX, '')
  };
}

export function sanitizeSearchHistoryPayload(
  item: SearchHistoryItem,
  ownerId: string,
  safeDocId?: string
) {
  const id = safeDocId
    ? toSafeFirestoreId(safeDocId, 'sh')
    : toSafeFirestoreId(
        `${item.query.toLowerCase()}__${item.exactPhrase ? '1' : '0'}__${item.booleanMode}`,
        'sh'
      );
  return {
    id,
    ownerId: toSafeFirestoreId(ownerId, 'uid'),
    query: clampString(item.query, BLUEPRINT_LIMITS.QUERY_MAX, 'search'),
    exactPhrase: Boolean(item.exactPhrase),
    booleanMode: (item.booleanMode === 'OR' ? 'OR' : 'AND') as 'AND' | 'OR',
    resultCount: clampInt(item.resultCount, 0, 10_000_000, 0),
    timestamp: clampInt(item.timestamp, 0, 9_999_999_999_999, Date.now()),
    isAlert: Boolean(item.isAlert),
    lastCheckedTimestamp: clampInt(item.lastCheckedTimestamp, 0, 9_999_999_999_999, Date.now()),
    latestPaperIds: clampStringArray(item.latestPaperIds, BLUEPRINT_LIMITS.PAPER_IDS_MAX, 180),
    newCount: clampInt(item.newCount, 0, 100_000, 0)
  };
}

export function sanitizeDriveDocPayload(doc: DriveDoc, ownerId: string) {
  return {
    id: toSafeFirestoreId(doc.id, 'drive'),
    ownerId: toSafeFirestoreId(ownerId, 'uid'),
    type: 'internal' as const,
    category: clampString(doc.category, BLUEPRINT_LIMITS.CATEGORY_MAX, 'SOPs & Guidelines'),
    state: clampString(doc.state, BLUEPRINT_LIMITS.STATE_MAX, 'National'),
    title: clampString(doc.title, BLUEPRINT_LIMITS.TITLE_MAX, 'Untitled Document'),
    code: clampString(doc.code, BLUEPRINT_LIMITS.CODE_MAX, 'SPM-NIWAS/DOC'),
    year: clampInt(doc.year, 1900, 2100, new Date().getFullYear()),
    authors: clampStringArray(doc.authors, BLUEPRINT_LIMITS.AUTHORS_MAX, BLUEPRINT_LIMITS.AUTHOR_NAME_MAX),
    venue: clampString(doc.venue, BLUEPRINT_LIMITS.VENUE_MAX, 'SPM-NIWAS Knowledge Repository'),
    driveFolder: clampString(doc.driveFolder, BLUEPRINT_LIMITS.DRIVE_FOLDER_MAX, 'SPM-NIWAS_Knowledge_Repository'),
    driveUrl: clampString(doc.driveUrl ?? '', BLUEPRINT_LIMITS.DRIVE_URL_MAX, ''),
    fileSize: clampString(doc.fileSize, BLUEPRINT_LIMITS.FILE_SIZE_MAX, 'PDF'),
    lastSynced: clampString(doc.lastSynced, BLUEPRINT_LIMITS.LAST_SYNCED_MAX, 'Just synced'),
    abstract: clampString(doc.abstract, BLUEPRINT_LIMITS.ABSTRACT_MAX, ''),
    keyParameters: clampStringArray(doc.keyParameters, BLUEPRINT_LIMITS.KEY_PARAMS_MAX, 300),
    isPublic: true
  };
}

export function sanitizeRegistrationPayload(
  details: RegistrationDetails,
  ownerId: string,
  requestId: string
) {
  return {
    id: toSafeFirestoreId(requestId, 'reg'),
    ownerId: toSafeFirestoreId(ownerId, 'uid'),
    name: clampString(details.name, BLUEPRINT_LIMITS.USER_NAME_MAX, 'Applicant'),
    mobile: clampString(details.mobile, 15, ''),
    email: clampString(details.email.toLowerCase(), BLUEPRINT_LIMITS.EMAIL_MAX, ''),
    govtType: (details.govtType === 'State and UT' ? 'State and UT' : 'Central Govt') as
      | 'Central Govt'
      | 'State and UT',
    stateUt: clampString(details.stateUt, BLUEPRINT_LIMITS.STATE_MAX, ''),
    designation: clampString(details.designation, BLUEPRINT_LIMITS.DESIGNATION_MAX, ''),
    organisation: clampString(details.organisation, BLUEPRINT_LIMITS.ORGANISATION_MAX, ''),
    status: 'pending' as const
  };
}
