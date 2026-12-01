import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLUEPRINT_LIMITS,
  deserializeSavedItem,
  sanitizeCustomListPayload,
  sanitizeDriveDocPayload,
  sanitizeRegistrationPayload,
  sanitizeSavedItemPayload,
  sanitizeSearchHistoryPayload,
  toSafeFirestoreId
} from './firestoreSanitizers';
import type { DriveDoc, Paper } from '../types/gyankosh';

test('toSafeFirestoreId always outputs valid <=128 alphanumeric/underscore/hyphen IDs', () => {
  const regex = /^[a-zA-Z0-9_-]+$/;
  const doiId = toSafeFirestoreId('doi:10.1016/j.watres.2024.121045');
  assert.ok(regex.test(doiId));
  assert.ok(doiId.length >= 1 && doiId.length <= BLUEPRINT_LIMITS.ID_MAX);

  const oversized = toSafeFirestoreId('x'.repeat(500), 'item');
  assert.ok(regex.test(oversized));
  assert.ok(oversized.length <= BLUEPRINT_LIMITS.ID_MAX);

  const alreadySafe = toSafeFirestoreId('reading-list-171000000');
  assert.equal(alreadySafe, 'reading-list-171000000');
});

test('sanitizeSavedItemPayload clamps oversized fields and round-trips cleanly', () => {
  const hugePaper: Paper = {
    id: 'openalex:https://openalex.org/W123456',
    type: 'external',
    title: 'A'.repeat(900),
    authors: Array.from({ length: 40 }, (_, i) => `Author ${i}`),
    venue: 'V'.repeat(400),
    year: 2025,
    citations: 42,
    doi: '10.1234/example',
    isOa: true,
    pdfUrl: 'https://example.org/paper.pdf',
    sources: Array.from({ length: 20 }, (_, i) => `Source ${i}`),
    abstract: 'B'.repeat(6500)
  };

  const payload = sanitizeSavedItemPayload(hugePaper, 'uid_123', undefined, 'list-1');
  assert.equal(payload.title.length, BLUEPRINT_LIMITS.TITLE_MAX);
  assert.equal(payload.authors.length, BLUEPRINT_LIMITS.AUTHORS_MAX);
  assert.equal(payload.venue.length, BLUEPRINT_LIMITS.VENUE_MAX);
  assert.equal(payload.sources.length, BLUEPRINT_LIMITS.SOURCES_MAX);
  assert.equal(payload.abstract.length, BLUEPRINT_LIMITS.ABSTRACT_MAX);
  assert.equal(payload.listId, 'list-1');
  assert.equal(payload.itemId, hugePaper.id);

  const restored = deserializeSavedItem(payload as unknown as Record<string, unknown>);
  assert.equal(restored.id, hugePaper.id);
  assert.equal(restored.type, 'external');
  assert.equal((restored as Paper).citations, 42);
});

test('sanitizeCustomListPayload, sanitizeSearchHistoryPayload, sanitizeDriveDocPayload, and sanitizeRegistrationPayload enforce blueprint constraints', () => {
  const listPayload = sanitizeCustomListPayload(
    { id: 'list/1', name: '  FSTP Guide  ', description: 'D'.repeat(700) },
    'uid_1'
  );
  assert.ok(/^[a-zA-Z0-9_-]+$/.test(listPayload.id));
  assert.equal(listPayload.description.length, BLUEPRINT_LIMITS.LIST_DESC_MAX);

  const historyPayload = sanitizeSearchHistoryPayload(
    {
      id: 'sh:1',
      query: 'fecal sludge',
      exactPhrase: true,
      booleanMode: 'OR',
      resultCount: 120,
      timestamp: 1700000000000,
      isAlert: true,
      lastCheckedTimestamp: 1700000000000,
      latestPaperIds: Array.from({ length: 150 }, (_, i) => `p-${i}`),
      newCount: 3
    },
    'uid_1'
  );
  assert.equal(historyPayload.latestPaperIds.length, BLUEPRINT_LIMITS.PAPER_IDS_MAX);
  assert.equal(historyPayload.booleanMode, 'OR');

  const driveDoc: DriveDoc = {
    id: 'drive-01',
    type: 'internal',
    category: 'SOPs & Guidelines',
    state: 'Odisha',
    title: 'FSSM SOP',
    code: 'SPM/2025/01',
    year: 2025,
    authors: ['SPM-NIWAS'],
    venue: 'SPM-NIWAS',
    driveFolder: 'SOPs',
    fileSize: '2 MB',
    lastSynced: 'Today',
    abstract: 'Summary',
    keyParameters: ['Param 1']
  };
  const drivePayload = sanitizeDriveDocPayload(driveDoc, 'uid_admin');
  assert.equal(drivePayload.isPublic, true);
  assert.equal(drivePayload.type, 'internal');

  const regPayload = sanitizeRegistrationPayload(
    {
      name: 'Dr. A. Sen',
      mobile: '9876543210',
      email: 'ASEN@GMAIL.COM',
      govtType: 'State and UT',
      stateUt: 'West Bengal',
      designation: 'Director',
      organisation: 'PHED'
    },
    'uid_1',
    'reg-1'
  );
  assert.equal(regPayload.status, 'pending');
  assert.equal(regPayload.email, 'asen@gmail.com');
});
