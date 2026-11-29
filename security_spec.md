# MicroLand Nexus — Security & Access Specification

## 1. Data Invariants
1. All public news queries may only read articles whose `status == 'Published'`; drafts, pending reviews, and archived items are restricted to authenticated staff (`Super Admin`, `Content Manager`, `Administrator`, `Editor`).
2. Visitor PII (`event_registrations`, `contact_messages`, `subscribers`) may be created by public visitors with schema validation and safe initial status, and may NEVER be read, listed, updated, or deleted by unauthenticated or non-admin users.
3. Role elevation is strictly prohibited: only `Super Admin` may create, update, or delete admin accounts and roles in `/admins/{adminUid}` or `/api/admin/users`.
4. Three primary admin role tiers are enforced both on the server and Firestore:
   - `Super Admin`: Full administrative permissions, user/role governance, audit logs, and all content.
   - `Content Manager`: Full editorial/media/events/leadership/achievements management, without user/role administration.
   - `Event Manager`: Add events, edit own (`createdBy`) events, attach event media/PDFs, and track event status/registrations.
5. `Event Manager` ownership invariant: updating or deleting events owned by another staff member is denied (`PERMISSION_DENIED` / `403`).
6. All document IDs must pass `^[a-zA-Z0-9_-]+$` and length `<= 128`.
7. Passwords for local staff accounts are hashed using `bcryptjs` (cost 12) or `scrypt`; zero hardcoded default passwords exist in source.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED / 401 / 403)
1. Unauthenticated read of `/contact_messages` (PII exfiltration).
2. Unauthenticated read of `/event_registrations` (attendee PII exfiltration).
3. Unauthenticated list of `/news` without `status == 'Published'` (draft leak).
4. Unauthenticated create in `/contact_messages` with `status: 'Replied'` or ghost field `isAdmin: true`.
5. Unauthenticated `POST /api/cms/events` or `POST /api/upload` without valid staff authentication.
6. Authenticated `Event Manager` attempting to edit/delete an event whose `createdBy != request.auth.uid` or access `/api/admin/users`.
7. Authenticated `Content Manager` attempting to create/delete `/admins/{uid}` or access `/api/admin/activity-logs`.
8. Unverified email spoofing `alamer122non@gmail.com` (`email_verified: false`) attempting admin write.
9. Injecting oversized 200-char document ID (`../etc/passwd` or 1.5KB string) in `/news/{newsId}`.
10. Uploading disguised `.html`, `.svg`, `.js`, or `.exe` payloads via `/api/upload`.
11. Attempting `/api/admin/bootstrap` after an active Super Admin account already exists.
12. Unauthenticated write to `/audit_logs/{logId}` to forge administrative activity.
