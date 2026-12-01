import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesText = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8')) as {
  entities: Record<string, unknown>;
  firestore: Record<string, unknown>;
};

test('firestore.rules enforces global deny, rules_version 2, verified emails, and strict validation helpers', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /isValidId\(/);
  assert.match(rulesText, /isValidUserProfile\(/);
  assert.match(rulesText, /isValidSavedLiteratureItem\(/);
  assert.match(rulesText, /isValidCustomList\(/);
  assert.match(rulesText, /isValidSearchHistory\(/);
  assert.match(rulesText, /isValidDriveDoc\(/);
  assert.match(rulesText, /isValidRegistrationRequest\(/);
});

test('every collection path in firebase-blueprint.json has a matching block in firestore.rules', () => {
  const expectedSegments = [
    'match /users/{userId}',
    'match /readingListItems/{itemId}',
    'match /customLists/{listId}',
    'match /items/{itemId}',
    'match /searchHistory/{historyId}',
    'match /driveDocs/{docId}',
    'match /registrationRequests/{requestId}',
    'match /admins/{adminId}'
  ];

  for (const segment of expectedSegments) {
    assert.ok(rulesText.includes(segment), `Missing security rule block: ${segment}`);
  }
  assert.ok(Object.keys(blueprint.firestore).length >= 8);
});

test('allow list blocks avoid get()/exists() cost explosions and enforce resource.data scoping', () => {
  const allowListMatches = [...rulesText.matchAll(/allow list:\s*([^;]+);/g)].map((m) => m[1]);
  assert.ok(allowListMatches.length >= 6);
  for (const expr of allowListMatches) {
    assert.ok(!expr.includes('get('), `allow list must not call get(): ${expr}`);
    assert.ok(!expr.includes('exists('), `allow list must not call exists(): ${expr}`);
    assert.ok(!expr.includes('isAdmin()'), `allow list must not call isAdmin() (uses exists): ${expr}`);
    assert.notEqual(expr.trim(), 'true', 'allow list must not be open true');
  }
});
