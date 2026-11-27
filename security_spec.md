# Eternal Bloom Security Specification

## 1. Data Invariants
- Public visitors may read `flowers`, `albums`, `photos`, and `comments` so anyone can explore the garden, view memory albums, and read photo comments.
- Verified signed-in users (`request.auth != null && request.auth.token.email_verified == true`) may plant, move, rotate, resize, and remove `flowers`, manage independent per-flower `albums`, upload/edit/reorder/delete `photos`, and post `comments` on existing albums/photos (`authorUid == request.auth.uid`), subject to strict Eight-Pillar schema, range, and size validation.
- Every `Flower` must reference an existing `Album` (`exists(/databases/$(database)/documents/albums/$(incoming().albumId))`) on creation and update.
- Every `Photo` must reference an existing `Album` (`exists(/databases/$(database)/documents/albums/$(incoming().albumId))`) on creation and update.
- Every `PhotoComment` must enforce `authorUid == request.auth.uid`, reference an existing `Album`, and only be deletable by the comment author or an admin.
- Every `createdAt` field is immutable and validated against `request.time` on creation; `updatedAt` is validated against `request.time` on creation and update.
- User `profiles/{userId}` are strictly private (`isOwner(userId) || isAdmin()`) to prevent PII (`email`) exposure, and non-admins cannot self-assign `role: 'admin'`.
- All document IDs are validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).

## 2. Adversarial Payloads Guarded Against
1. Unauthenticated flower write (`request.auth == null`) -> DENIED
2. Unverified-email user flower creation (`email_verified == false`) -> DENIED
3. Unverified email spoofing admin email (`email_verified == false`) -> DENIED
4. Shadow field injection on flower update (`isVerified: true`) -> DENIED via `hasOnly`
5. Orphaned flower referencing non-existent `albumId` -> DENIED via `exists()`
6. Orphaned photo referencing non-existent `albumId` -> DENIED via `exists()`
7. Self-escalation in `profiles/{uid}` (`role: 'admin'`) -> DENIED
8. Cross-user PII read on `profiles/{otherUid}` -> DENIED
9. Oversized string DoS on `caption` (>160 chars) or `id` (>128 chars) -> DENIED
10. Client-forged `createdAt` timestamp mismatch -> DENIED (`incoming().createdAt == request.time`)
11. Immutable `createdAt` mutation on update -> DENIED (`incoming().createdAt == existing().createdAt`)
12. Direct write to `/admins/{uid}` by non-admin -> DENIED
