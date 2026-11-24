# Security Specification & Payload-First TDD

## Data Invariants
1. **First-to-Claim Owner Lock**: `/hubConfig/main` can only transition `ownerUid` from `""` to `request.auth.uid` by a verified Google account; once claimed, `ownerUid` cannot be overwritten by any non-Super-Admin user.
2. **PII Isolation**: `ownerEmail` is never stored in `/hubConfig/main`. It is isolated in `/hubPrivate/owner` and readable strictly by the claimed owner or verified Super Admin.
3. **Super Admin Authority**: Only `request.auth.token.email == 'talangkamagalingmanghila@gmail.com'` with `request.auth.token.email_verified == true` can alter `lockedGames`, `announcement`, or reset `ownerUid`.
4. **Temporal & Structural Integrity**: All `createdAt` / `updatedAt` fields must equal `request.time`, IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string has strict `.size()` bounds.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Claim**: Write to `/hubConfig/main` with `request.auth == null`.
2. **Unverified Email Spoof**: Write with `email == 'talangkamagalingmanghila@gmail.com'` and `email_verified == false`.
3. **Owner Hijack**: Non-owner attempting to update `ownerUid` when `existing().ownerUid != ''`.
4. **Shadow Field Injection**: Update `/hubConfig/main` with an extra key `isAdmin: true`.
5. **Privilege Escalation on Tiers**: Channel Owner (non-Super-Admin) attempting to unlock/lock `lockedGames`.
6. **Announcement Spoofing**: Channel Owner (non-Super-Admin) attempting to modify `announcement`.
7. **PII Blanket Read**: Non-owner, non-admin signed-in user reading `/hubPrivate/owner`.
8. **Fake Timestamp**: Creating or updating `/hubConfig/main` with a client-forged `updatedAt` != `request.time`.
9. **Immutable `createdAt` Tampering**: Updating `/hubConfig/main` and altering `createdAt`.
10. **ID Poisoning**: Reading/writing `/leaderboard/<1500-char-id>` or `/leaderboard/bad$id`.
11. **Leaderboard Type Poisoning**: Writing `/leaderboard/p1` with `points: "9999"` (string instead of number) or negative/excessive string length (`name` > 40 chars).
12. **Unauthorized Leaderboard Edit**: Non-owner guest attempting to create or delete `/leaderboard/p1`.
