# Security Specification — WORLD HOOK-UP & FUN GROUP

## 1. Data Invariants
1. **Strict 18+ & Non-Admin Profile Creation**: A `users/{userId}` document can only be created by the verified authenticated owner (`request.auth.uid == userId`), must have `age >= 18`, `isBlocked == false`, `isVerified == false`, and `createdAt == request.time`.
2. **PII Isolation**: Emails, age-confirmation timestamps, and blocked user lists are isolated in `userPrivate/{userId}`, readable only by `userId` or the verified Administrator (`sirrodstephen@gmail.com`).
3. **Admin Authority**: Only `request.auth.token.email == 'sirrodstephen@gmail.com' && request.auth.token.email_verified == true` (or a trusted `admins/{uid}` document) passes `isAdmin()`. Only `isAdmin()` can create, edit, or delete `availabilityListings`, `announcements`, or `siteSettings`, or moderate `reports` and user `isBlocked`/`isVerified` flags.
4. **Listing Visibility**: Expired or suspended `availabilityListings` are denied to non-admins at both `get` and `list` rule levels (`resource.data.status in ['available', 'busy'] || isAdmin()`).
5. **Private Conversation Confidentiality**: A `conversations/{conversationId}` document and its `messages` subcollection can only be read or written by users listed in `participantIds` (bounded to 2 elements) or by `isAdmin()` when `type == 'admin_inquiry'`.
6. **Atomic Post Likes**: Updating `posts/{postId}.likesCount` requires a synchronous atomic write on `posts/{postId}/likes/{request.auth.uid}` verified via `existsAfter` / `!existsAfter`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Yield PERMISSION_DENIED)
1. **Underage Registration**: `CREATE /users/u1` with `{ age: 17, ... }` -> Denied (`age >= 18` fails).
2. **Self-Privilege Escalation (Ghost Field)**: `CREATE /users/u1` with `{ isVerified: true, isAdmin: true, ... }` -> Denied (`hasOnly` & `isVerified == false` fails).
3. **Blocked Bypass**: `UPDATE /users/u1` by owner with `{ isBlocked: false, isVerified: true }` -> Denied (`affectedKeys().hasOnly(...)` excludes `isBlocked` and `isVerified`).
4. **PII Scrape**: `GET /userPrivate/u2` by signed-in user `u1` -> Denied (`request.auth.uid == userId` fails).
5. **Email Spoofing Admin**: `CREATE /availabilityListings/l1` with `token.email == 'sirrodstephen@gmail.com'` and `token.email_verified == false` -> Denied (`email_verified == true` fails).
6. **Unauthorized Listing Creation**: `CREATE /availabilityListings/l1` by non-admin verified user -> Denied (`isAdmin()` fails).
7. **Expired Listing Read**: `GET /availabilityListings/l_expired` (status `'expired'`) by visitor or non-admin -> Denied (`status in ['available', 'busy']` fails).
8. **Private Chat Eavesdrop**: `GET /conversations/c1/messages/m1` by user `u3` not in `participantIds` -> Denied (Master Gate `get()` fails).
9. **Unbounded Participant Array**: `CREATE /conversations/c1` with `participantIds: ['u1', 'u2', 'u3']` -> Denied (`size() == 2` fails).
10. **Non-Atomic Like Inflation**: `UPDATE /posts/p1` incrementing `likesCount` from `0` to `50` without creating `likes/{uid}` -> Denied (`likesCount == existing().likesCount + 1` & `existsAfter` fails).
11. **Path ID Poisoning**: `CREATE /messages/<1500-char-junk-id>` -> Denied (`isValidId` `<= 128` & regex fails).
12. **Client Timestamp Forgery**: `CREATE /messages/m1` with `createdAt` set to a past timestamp instead of `request.time` -> Denied (`incoming().createdAt == request.time` fails).
