# Parallax Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`.
2. Every document under `/projects/{projectId}` requires an immutable `ownerId` matching `request.auth.uid`.
3. `list` queries on `/projects` explicitly enforce `resource.data.ownerId == request.auth.uid`.
4. All timestamp fields (`createdAt`, `updatedAt`) strictly enforce `request.time`.
5. No base64 image payloads or unbounded arrays are permitted inside Firestore documents; only compact metadata and numeric/boolean 3D settings maps are accepted.
6. All writes require `request.auth.token.email_verified == true`.

## Adversarial Test Cases (Dirty Dozen)
1. Unauthenticated read of `/users/u1` -> DENIED
2. Unauthenticated write to `/projects/p1` -> DENIED
3. Cross-user read of `/users/victim` by `attacker` -> DENIED
4. Cross-user update of `/projects/victimProj` by `attacker` -> DENIED
5. Shadow field injection (`isAdmin: true`) on `/users/u1` create -> DENIED
6. Unverified email write to `/projects/p1` -> DENIED
7. Spoofed `ownerId` on `/projects/p1` create -> DENIED
8. Mutating immutable `ownerId` on `/projects/p1` update -> DENIED
9. Spoofed client timestamp on `createdAt` -> DENIED
10. Oversized 1KB document ID path poisoning -> DENIED
11. Unscoped `list` query on `/projects` without `where('ownerId', '==', uid)` -> DENIED
12. Invalid enum (`depthMode: 'hacked'`) or oversized `title` (>80 chars) -> DENIED
