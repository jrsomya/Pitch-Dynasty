# Pitch Dynasty Multiplayer Security Specification

## Data Invariants
1. **Unique Identity & Profile Isolation (`/users/{userId}`)**: A user profile contains PII (`email`) and can only be read, created, or updated by `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`).
2. **Room Membership Gate (`/rooms/{roomCode}`)**: Only verified authenticated users whose UID is listed in `memberUids` (max 3 brothers) can read or update an active room, except joining a `LOBBY` room that has fewer than 3 members (`memberUids.size() < 3`) by adding strictly their own `request.auth.uid`.
3. **Optimistic Concurrency & Immutable Host/Code**: On any room state update, `incoming().roomCode == existing().roomCode`, `incoming().hostUid == existing().hostUid`, `incoming().createdAt == existing().createdAt`, and `incoming().version == existing().version + 1` (preventing blind overwrites between brothers).
4. **Member Presence Integrity (`/rooms/{roomCode}/members/{memberUid}`)**: Members in the room can read each other's public presence and club badge info, while only `request.auth.uid == memberUid` can create or update their own seat (`uid == request.auth.uid`).
5. **Private Club Isolation (`/rooms/{roomCode}/clubPrivates/{clubId}`)**: Private budgets, internal player OVRs, wages, facilities, staff, sponsors, and academy records are readable and writable **exclusively** by `resource.data.ownerUid == request.auth.uid` (and the user must be a member of the parent room). Another brother's client NEVER receives read permission.

## Adversarial Payloads Tested
1. Unauthenticated read/write to `/rooms/ABC123` -> `PERMISSION_DENIED`.
2. Unverified email account writing to `/users/{uid}` -> `PERMISSION_DENIED`.
3. User A reading User B's `/users/{userB}` email PII -> `PERMISSION_DENIED`.
4. Blanket list query on `/users` -> `PERMISSION_DENIED`.
5. Brother 2 reading Brother 1's `/rooms/ABC123/clubPrivates/human_1` -> `PERMISSION_DENIED`.
6. Brother 2 forging `ownerUid: brother1Uid` on `clubPrivates` create -> `PERMISSION_DENIED`.
7. Non-member user reading `/rooms/ABC123` when room is `ACTIVE` and full -> `PERMISSION_DENIED`.
8. Shadow field injection (`isAdmin: true`) on `/users/{uid}` or `/rooms/{roomCode}` -> `PERMISSION_DENIED`.
9. Oversized `roomCode` (1.5KB string) -> `PERMISSION_DENIED` (`isValidRoomCode`).
10. Overwriting room state with stale/equal `version` (`incoming().version == existing().version`) -> `PERMISSION_DENIED`.
11. Mutating immutable `hostUid` or `createdAt` during room update -> `PERMISSION_DENIED`.
12. Non-host starting the game (`status` transition `'LOBBY' -> 'ACTIVE'` by non-host) -> `PERMISSION_DENIED`.
