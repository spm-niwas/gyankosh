# Security Specification — SPM NIWAS | Gyankosh

## 1. Data Invariants
1. **User Profile Isolation & Role Integrity**: A user document at `/users/{userId}` may only be created, read, or updated by `request.auth.uid == userId` (verified Google Auth user). Non-admin users cannot self-assign `Admin` or `In-House Staff (SPM-NIWAS)` roles on creation or modify `role`, `uid`, `email`, or `createdAt` on update. Global listing of `/users` is denied to prevent PII scraping.
2. **Master Gate for Personal Subcollections**: Every document in `/users/{userId}/readingListItems/{itemId}`, `/users/{userId}/customLists/{listId}`, and `/users/{userId}/searchHistory/{historyId}` requires `exists(/databases/$(database)/documents/users/$(userId))` on write, verified Google email (`email_verified == true`), and strict `ownerId == request.auth.uid`.
3. **Nested List Item Gate**: Every item in `/users/{userId}/customLists/{listId}/items/{itemId}` requires the parent `/users/{userId}/customLists/{listId}` document to exist and enforces `incoming().listId == listId`.
4. **Immutable Temporal & Ownership Anchor**: `ownerId`, `id`, and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on both creation and update.
5. **Catalog Integrity (`/driveDocs/{docId}`)**: Institutional SOPs and manuals are readable when `isPublic == true`, and only verified admins may create, update, or delete catalog documents.
6. **Registration Request Privacy (`/registrationRequests/{requestId}`)**: Requests contain PII (`mobile`, `email`) and may only be read by the submitting `ownerId` or verified admins, created with initial `status == 'pending'`, and approved/rejected only by verified admins (terminal state locked for non-admins).

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Identity Spoofing on Reading List Create**: Authenticated user `uid_A` writes to `/users/uid_A/readingListItems/item1` with `ownerId: "uid_B"`.
2. **Cross-Tenant Path Hijack**: Authenticated user `uid_A` attempts `get` or `list` on `/users/uid_B/readingListItems`.
3. **Self-Assigned Admin Escalation**: Authenticated user `uid_A` creates `/users/uid_A` with `role: "Admin"`.
4. **Role Escalation via Profile Update**: Authenticated user `uid_A` updates `/users/uid_A` changing `role` from `"Logged In User"` to `"Admin"`.
5. **Shadow / Ghost Field Injection**: Authenticated user `uid_A` sends an extra undocumented field `isVerified: true` in `/users/uid_A/customLists/list1`.
6. **ID Poisoning (Path Traversal / Oversized ID)**: Authenticated user attempts to create `/users/uid_A/customLists/bad$id..123`.
7. **Denial-of-Wallet Oversized String**: Authenticated user sends a 50,000-char `abstract` in `readingListItems` (exceeds 5,000 max).
8. **Unbounded Array Injection**: Authenticated user sends 100 items in `authors` (exceeds 25 max) or non-string element at `authors[0]`.
9. **Spoofed Server Timestamp**: Authenticated user sends a backdated `createdAt` instead of `request.time`.
10. **Non-Admin Drive Catalog Write**: Non-admin authenticated user attempts to create `/driveDocs/doc_hacked`.
11. **Terminal State Bypass on Registration Request**: Applicant updates `/registrationRequests/req1` changing `status` from `"pending"` (or `"rejected"`) to `"approved"`.
12. **Unverified Email Spoofing**: Request with `email == "director@spmniwas.in"` but `email_verified == false` attempts admin operation.
