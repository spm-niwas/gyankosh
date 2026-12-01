import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AuthUser,
  CustomReadingList,
  DriveDoc,
  ReadingListItem,
  RegistrationDetails,
  SearchHistoryItem
} from '../types/gyankosh';
import {
  BLUEPRINT_LIMITS,
  clampString,
  deserializeSavedItem,
  sanitizeCustomListPayload,
  sanitizeDriveDocPayload,
  sanitizeRegistrationPayload,
  sanitizeSavedItemPayload,
  sanitizeSearchHistoryPayload,
  toSafeFirestoreId
} from '../utils/firestoreSanitizers';

const ADMIN_BOOTSTRAP_EMAIL = 'director@spmniwas.in';

export async function ensureUserProfile(user: FirebaseUser): Promise<AuthUser> {
  const uid = toSafeFirestoreId(user.uid, 'uid');
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  const email = clampString(user.email || 'user@gmail.com', BLUEPRINT_LIMITS.EMAIL_MAX);
  const name = clampString(user.displayName || email.split('@')[0] || 'Researcher', BLUEPRINT_LIMITS.USER_NAME_MAX);
  const avatarUrl = clampString(user.photoURL || '', BLUEPRINT_LIMITS.AVATAR_URL_MAX);
  const isBootstrappedAdmin =
    Boolean(user.emailVerified) && email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const initialRole = isBootstrappedAdmin ? 'Admin' : 'Logged In User';
      await setDoc(userRef, {
        uid,
        name,
        email,
        avatarUrl,
        role: initialRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return {
        loggedIn: true,
        name,
        email,
        avatarUrl,
        role: initialRole
      };
    }

    const existing = snap.data() as Record<string, unknown>;
    const storedRole = clampString(existing.role, BLUEPRINT_LIMITS.ROLE_MAX, 'Logged In User');
    const resolvedRole = isBootstrappedAdmin ? 'Admin' : storedRole;

    if (
      existing.name !== name ||
      existing.avatarUrl !== avatarUrl ||
      (isBootstrappedAdmin && existing.role !== 'Admin')
    ) {
      const patch: Record<string, unknown> = {
        name,
        avatarUrl,
        updatedAt: serverTimestamp()
      };
      if (isBootstrappedAdmin && existing.role !== 'Admin') {
        patch.role = 'Admin';
      }
      await updateDoc(userRef, patch);
    }

    return {
      loggedIn: true,
      name,
      email: clampString(existing.email || email, BLUEPRINT_LIMITS.EMAIL_MAX),
      avatarUrl,
      role: resolvedRole
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeReadingListItems(
  uid: string,
  onData: (items: ReadingListItem[]) => void
): Unsubscribe {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const path = `users/${safeUid}/readingListItems`;
  const q = query(collection(db, path), where('ownerId', '==', safeUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const docs = snapshot.docs.map((d) => ({
        item: deserializeSavedItem(d.data() as Record<string, unknown>),
        ts: (d.data().createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0
      }));
      docs.sort((a, b) => a.ts - b.ts);
      onData(docs.map((entry) => entry.item));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addReadingListItem(uid: string, item: ReadingListItem): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const docId = toSafeFirestoreId(item.id, 'item');
  const path = `users/${safeUid}/readingListItems/${docId}`;
  const ref = doc(db, 'users', safeUid, 'readingListItems', docId);
  const payload = sanitizeSavedItemPayload(item, safeUid, docId);

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeReadingListItem(uid: string, itemId: string): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const docId = toSafeFirestoreId(itemId, 'item');
  const path = `users/${safeUid}/readingListItems/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'readingListItems', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeCustomReadingLists(
  uid: string,
  onData: (lists: CustomReadingList[]) => void
): Unsubscribe {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const listsPath = `users/${safeUid}/customLists`;
  const q = query(collection(db, listsPath), where('ownerId', '==', safeUid));

  let itemUnsubs: Unsubscribe[] = [];
  let listHeaders: Array<{ id: string; name: string; description: string; ts: number }> = [];
  const itemsByList = new Map<string, ReadingListItem[]>();

  const emitCombined = () => {
    const combined: CustomReadingList[] = listHeaders.map((header) => ({
      id: header.id,
      name: header.name,
      description: header.description,
      items: itemsByList.get(header.id) || []
    }));
    onData(combined);
  };

  const unsubLists = onSnapshot(
    q,
    (snapshot) => {
      itemUnsubs.forEach((u) => u());
      itemUnsubs = [];

      listHeaders = snapshot.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: clampString(data.id || d.id, BLUEPRINT_LIMITS.ID_MAX),
            name: clampString(data.name, BLUEPRINT_LIMITS.LIST_NAME_MAX),
            description: clampString(data.description, BLUEPRINT_LIMITS.LIST_DESC_MAX),
            ts: (data.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0
          };
        })
        .sort((a, b) => a.ts - b.ts);

      const activeIds = new Set(listHeaders.map((l) => l.id));
      for (const existingId of Array.from(itemsByList.keys())) {
        if (!activeIds.has(existingId)) itemsByList.delete(existingId);
      }

      if (listHeaders.length === 0) {
        emitCombined();
        return;
      }

      listHeaders.forEach((header) => {
        const itemsPath = `users/${safeUid}/customLists/${header.id}/items`;
        const itemsQ = query(collection(db, itemsPath), where('ownerId', '==', safeUid));
        const unsub = onSnapshot(
          itemsQ,
          (itemsSnap) => {
            const items = itemsSnap.docs.map((itemDoc) =>
              deserializeSavedItem(itemDoc.data() as Record<string, unknown>)
            );
            itemsByList.set(header.id, items);
            emitCombined();
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, itemsPath);
          }
        );
        itemUnsubs.push(unsub);
      });

      emitCombined();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, listsPath);
    }
  );

  return () => {
    itemUnsubs.forEach((u) => u());
    unsubLists();
  };
}

export async function createCustomListInFirestore(
  uid: string,
  list: { id: string; name: string; description: string }
): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const payload = sanitizeCustomListPayload(list, safeUid);
  const path = `users/${safeUid}/customLists/${payload.id}`;

  try {
    await setDoc(doc(db, 'users', safeUid, 'customLists', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomListInFirestore(uid: string, listId: string): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const safeListId = toSafeFirestoreId(listId, 'list');
  const listPath = `users/${safeUid}/customLists/${safeListId}`;
  const itemsPath = `${listPath}/items`;

  try {
    const itemsSnap = await getDocs(query(collection(db, itemsPath), where('ownerId', '==', safeUid)));
    const batch = writeBatch(db);
    itemsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', safeUid, 'customLists', safeListId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, listPath);
  }
}

export async function addItemToCustomListInFirestore(
  uid: string,
  listId: string,
  item: ReadingListItem
): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const safeListId = toSafeFirestoreId(listId, 'list');
  const docId = toSafeFirestoreId(item.id, 'item');
  const path = `users/${safeUid}/customLists/${safeListId}/items/${docId}`;
  const payload = sanitizeSavedItemPayload(item, safeUid, docId, safeListId);

  try {
    await setDoc(doc(db, 'users', safeUid, 'customLists', safeListId, 'items', docId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeItemFromCustomListInFirestore(
  uid: string,
  listId: string,
  itemId: string
): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const safeListId = toSafeFirestoreId(listId, 'list');
  const docId = toSafeFirestoreId(itemId, 'item');
  const path = `users/${safeUid}/customLists/${safeListId}/items/${docId}`;

  try {
    await deleteDoc(doc(db, 'users', safeUid, 'customLists', safeListId, 'items', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSearchHistory(
  uid: string,
  onData: (items: SearchHistoryItem[]) => void
): Unsubscribe {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const path = `users/${safeUid}/searchHistory`;
  const q = query(collection(db, path), where('ownerId', '==', safeUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: SearchHistoryItem[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: clampString(data.id || d.id, BLUEPRINT_LIMITS.ID_MAX),
          query: clampString(data.query, BLUEPRINT_LIMITS.QUERY_MAX),
          exactPhrase: Boolean(data.exactPhrase),
          booleanMode: data.booleanMode === 'OR' ? 'OR' : 'AND',
          resultCount: Number(data.resultCount) || 0,
          timestamp: Number(data.timestamp) || 0,
          isAlert: Boolean(data.isAlert),
          lastCheckedTimestamp: Number(data.lastCheckedTimestamp) || 0,
          latestPaperIds: Array.isArray(data.latestPaperIds)
            ? data.latestPaperIds.map((x) => String(x))
            : [],
          newCount: Number(data.newCount) || 0
        };
      });
      items.sort((a, b) => b.timestamp - a.timestamp);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertSearchHistoryInFirestore(
  uid: string,
  item: SearchHistoryItem
): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const payload = sanitizeSearchHistoryPayload(item, safeUid, item.id);
  const path = `users/${safeUid}/searchHistory/${payload.id}`;
  const ref = doc(db, 'users', safeUid, 'searchHistory', payload.id);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        resultCount: payload.resultCount,
        timestamp: payload.timestamp,
        isAlert: payload.isAlert,
        lastCheckedTimestamp: payload.lastCheckedTimestamp,
        latestPaperIds: payload.latestPaperIds,
        newCount: payload.newCount,
        updatedAt: serverTimestamp()
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSearchHistoryInFirestore(
  uid: string,
  historyId: string
): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const safeId = toSafeFirestoreId(historyId, 'sh');
  const path = `users/${safeUid}/searchHistory/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'searchHistory', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePublicDriveDocs(
  onData: (docs: DriveDoc[]) => void
): Unsubscribe {
  const path = 'driveDocs';
  const q = query(collection(db, path), where('isPublic', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      const docs: DriveDoc[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: clampString(data.id || d.id, BLUEPRINT_LIMITS.ID_MAX),
          type: 'internal',
          category: clampString(data.category, BLUEPRINT_LIMITS.CATEGORY_MAX, 'SOPs & Guidelines'),
          state: clampString(data.state, BLUEPRINT_LIMITS.STATE_MAX, 'National'),
          title: clampString(data.title, BLUEPRINT_LIMITS.TITLE_MAX),
          code: clampString(data.code, BLUEPRINT_LIMITS.CODE_MAX),
          year: Number(data.year) || new Date().getFullYear(),
          authors: Array.isArray(data.authors) ? data.authors.map((a) => String(a)) : [],
          venue: clampString(data.venue, BLUEPRINT_LIMITS.VENUE_MAX, 'SPM-NIWAS Knowledge Repository'),
          driveFolder: clampString(data.driveFolder, BLUEPRINT_LIMITS.DRIVE_FOLDER_MAX),
          driveUrl: clampString(data.driveUrl, BLUEPRINT_LIMITS.DRIVE_URL_MAX) || undefined,
          fileSize: clampString(data.fileSize, BLUEPRINT_LIMITS.FILE_SIZE_MAX),
          lastSynced: clampString(data.lastSynced, BLUEPRINT_LIMITS.LAST_SYNCED_MAX),
          abstract: clampString(data.abstract, BLUEPRINT_LIMITS.ABSTRACT_MAX),
          keyParameters: Array.isArray(data.keyParameters)
            ? data.keyParameters.map((k) => String(k))
            : []
        };
      });
      onData(docs);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createDriveDocInFirestore(uid: string, driveDoc: DriveDoc): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const payload = sanitizeDriveDocPayload(driveDoc, safeUid);
  const path = `driveDocs/${payload.id}`;

  try {
    await setDoc(doc(db, 'driveDocs', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createRegistrationRequestInFirestore(
  uid: string,
  details: RegistrationDetails
): Promise<void> {
  const safeUid = toSafeFirestoreId(uid, 'uid');
  const requestId = `reg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = sanitizeRegistrationPayload(details, safeUid, requestId);
  const path = `registrationRequests/${payload.id}`;

  try {
    await setDoc(doc(db, 'registrationRequests', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
