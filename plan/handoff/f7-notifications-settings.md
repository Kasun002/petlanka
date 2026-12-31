# f7-notifications-settings

Design screens (ref-doc/Design.html): notification centre (client and admin), AdminSettings (fees, general, notifications).

## Scope
- Notifications: stored in-app notifications for clients (application submitted, info requested, approved, rejected, closed, licence expiring) and admins (new applications, assigned to you, unassigned, expiring) as the design shows; unread count, mark read, mark all read; replace both mock notification JSON files. In-app only: no email or SMS delivery exists, so never claim it does.
- Settings: general, fees and notification preferences as the design shows, persisted. Fees set here are what the apply flow charges and displays (today the constant LICENCE_FEES). Licence expiry/renewal numbers only if something actually uses them.
- Also replace apps/client/src/data/home.json if it is still mock content; report what it holds.
- No scheduler or new infrastructure unless unavoidable.

## Rules
- A user sees and marks only their own notifications. Reviewers never learn about applications not assigned to them. No personal data beyond what the recipient may already see.
- Only Super Admin changes settings (unless the f5 table says otherwise); everything is validated server side.
- A fee change never alters the fee already recorded on an existing application. The client must show the same fee the server will charge.
- A setting with no effect must not be offered as if it works: hide it or say it is not available.
- Notification creation must not break or double up the action that triggers it.

## Acceptance
1. Each event creates the right notification for the right people; counts and read state persist.
2. Fee change takes effect on new applications only and is shown before submitting.
3. Each role can do only what the table allows.
4. Client mobile and web, admin, en/si/ta. `pnpm lint`, `typecheck`, `test:unit`, `build`, `test:e2e` pass.

## API contract
Types: `packages/types/src/notification.ts`, `settings.ts` (new), `application.ts` (changed: `LICENCE_FEES` removed,
`licenceFee(fees, licenceType, sterilised)` moved to `settings.ts`, `expectedFee` added).

| Route (`/api/v1/...`) | Who | Input | Success |
|---|---|---|---|
| `GET client/notifications`, `GET admin/notifications` | own | `page`, `limit` (max 50) | 200 `NotificationList` |
| `POST {client,admin}/notifications/:id/read` | own | - | 204 |
| `POST {client,admin}/notifications/read-all` | own | - | 204 |
| `GET client/settings` | signed-in client | - | 200 `AppSettings` |
| `GET admin/settings` | every admin role | - | 200 `AppSettings` |
| `PUT admin/settings` | SUPER_ADMIN only | `UpdateSettingsBody` (all fields) | 200 `AppSettings` |
| `POST client/applications` (changed) | client | + `expectedFee` | as before |

Errors: 400 invalid input, or a district where applications are closed; 401; 403 wrong token type or role;
404 a notification that is not yours; 409 the fee differs from `expectedFee` (reload settings and ask again).

### Notification events
In-app only. Sent once per event and recipient.

| Type | Trigger | Client recipient | Admin recipients |
|---|---|---|---|
| `APPLICATION_SUBMITTED` | new application | owner | active SUPER_ADMIN, ADMIN |
| `INFO_REQUESTED` | request-info | owner | - |
| `APPLICATION_APPROVED` / `REJECTED` | decision | owner | - |
| `APPLICATION_CLOSED` | information deadline passed (noticed on next read) | owner | - |
| `LICENCE_EXPIRING` | expiry within 30 days (made when the list is read) | owner | SUPER_ADMIN, ADMIN |
| `APPLICATION_ASSIGNED` | assign or reassign | - | the assignee, unless they did it |
| `ASSIGNMENT_NEEDED` | assignee deactivated | - | active SUPER_ADMIN, ADMIN |

A reviewer only ever sees notifications of applications currently assigned to them (list, count and mark read).

### Settings
| Field | Effect | Default | Validation |
|---|---|---|---|
| `fees` (1 and 3 year, sterilised or not) | charged on new applications; recorded fees never change | 1500/2500, 4050/6750 | integers 1 to 1,000,000 |
| `districts` | applications only for pets kept there | all 25 | known names, unique, at least 1 |
| `organisationName` | shown by the client app | `PetLanka` | 1 to 100 |
| `supportEmail`, `supportPhone`, `officeHours` | shown by the client app | empty | email, phone, max 100; may be empty |

Not offered because nothing would use them: renewal and transfer fees, timezone, email and SMS preferences, client
"SMS reminders" / "Email updates", and the expiry window (fixed at 30 days).

## BE
Built:
- Migration `20261230141559_notifications_settings` (additive): `Notification` (with `NotificationType`, unique
  `dedupeKey`) and `Setting` (single row; no row means the defaults above). Applied to the dev database by rebuilding
  the backend container; volumes and data kept.
- `modules/notifications` (events in `notify.ts`, list and read in `notifications.service.ts`, expiry in
  `expiring.ts`), `modules/settings`, and the admin and client controllers.
- Events are stored after the action has committed and a failure is only logged, so an action never fails or repeats
  because of a notification. A lost notification is not retried.
- Apply flow charges the saved fee, checks `expectedFee` and the served districts.
- `AssignmentService.assign` now takes the acting admin's id.

Verified: backend typecheck, lint, 359 unit tests (new specs failed first), `test:integration` 10/10 on a scratch
database `petlanka_f7` in `postgres_test` (new `test/f7-notifications.integration.spec.ts`: concurrent events stored
once, read state, reviewer scope), no schema drift. Smoke over HTTP against that scratch database: settings save,
validation and read back, admin notification list and read-all. Root `build` passes. Root `typecheck` fails only in
`apps/client` (below). Live stack: backend healthy, new routes answer 401 without a token; no flow run on dev data.

FE notes:
- Client must change now: `licenceFee` takes the fees first (`LicenceTypeCard.tsx`, `OrderSummary.tsx`). Get them
  from `GET client/settings`, send `expectedFee` with the application, and on 409 reload the settings and show the
  new fee before the user submits again. Do not show a fee before settings have loaded.
- Client apply: offer only `settings.districts`; handle the closed-district 400.
- Show `organisationName` and the support details in the client (skip empty ones), or else do not offer them in admin
  Settings.
- Build notification text and links from `type`, `pet.name`, `application.number`, `expiresAt`, in en/si/ta, per app.
  `pet` is always set; `application` is null for `LICENCE_EXPIRING`. No "renew" or "late fee" wording.
  `APPLICATION_SUBMITTED` means "received" for a client and "new application" for an admin.
- Badge = `unread` from the list (`limit=1` if only the count is needed). Nothing is pushed: refetch or poll.
- Delete `data/notifications.json` (both apps) and `apps/client/src/data/home.json`: it holds only three mock
  notifications, so the home card can use the same list.
- Admin Settings: replace the mock General and Fees panels; remove species rows, renewal, transfer, timezone and the
  email/SMS panel (or say they are not available). Show the save button only for `EDIT_SETTINGS_ROLES`.

Open questions:
- The design prices Dog and Cat differently and lists renewal and transfer fees. The app charges the same for every
  species and has no renewal or transfer, so only the existing four fees are editable. Is species pricing wanted?
- No email or SMS is sent, so there are no notification preferences. Are in-app preferences wanted?
- Should the assignee be told when the applicant answers an information request? Not in the event list.
- The design's admin list also shows approved and rejected notices to staff. The scope above does not, so none.

## FE
Screens changed:
- Client: notification bell and panel (both headers), home notification card, home "Need help?" card (support phone, email
  and hours; hidden when none is set; also shown on mobile), organisation name in the web header, apply flow (fees from
  `client/settings`, `expectedFee`, 409 reload, closed-district screen, saving badge and discount computed from the fees).
- Admin: notification bell and panel; Settings as one page per the design (Organisation details, Districts served,
  Licence fee schedule). Tabs and the email/SMS panel removed. Read only for roles outside `EDIT_SETTINGS_ROLES`.
- Removed `data/notifications.json` (both apps), `data/home.json` and their types. No "SMS reminders" / "Email updates"
  toggles existed in the client code, so there was nothing to remove.

Routes: no new pages. Click-through: client `/applications/:id`, or `/pets/:id` for expiry; admin the same, and
`/assign` for `ASSIGNMENT_NEEDED`.

Behaviour: the list is read on navigation and when the panel opens (no polling); newest 50 only.

Verified: root lint, typecheck, test:unit (client 44, admin 47, backend 359) and build pass. `test:e2e` and a live or
visual check (320 to 1440, si/ta) not run; si/ta copy needs a native review.

Open questions:
- The design's Settings screen also has a "Roles & permissions" reference table. It is not a setting and was not built.
- The design has no notification centre screen: the existing dropdown panel was kept.

QA defects fixed (tests failed first):
1. Client web header: the clamp has its own element. Checked in a browser with the API mocked, 28/67/100 characters and
   unbroken, en/ta, 1024/1280/1440: 24 of 24 stay inside the header.
2. Escape returns focus to the bell, both apps.
3. `useNotifications` neither requests nor writes after unmount, both apps.
4. `SUPPORT_PHONE_REGEX` needs at least 7 digits.
5. New shared `SUPPORT_EMAIL_REGEX`, used by the admin form and the backend DTO in place of `@IsEmail`.
4 and 5 change `packages/types` and the backend DTO: **rebuild the backend** before checking them live.
Lint, typecheck (both `--force`), build pass; `test:unit --force` 5 of 5 (backend 365, client 51, admin 47).
`test:e2e` not re-run.

## Integration
Wired: BE and FE already met the contract; no code change was needed here. No mock import of `data/notifications.json`
or `data/home.json` is left.

Mismatches fixed: none found.

Verified on the rebuilt stack (volumes kept), API plus Chromium at 390 and 1440, all checks passed:
- Each event reached the right client, Super Admin/Admin and reviewer; a reviewer loses notices on reassignment (404 on
  mark read); other users see nothing and cannot mark.
- Click-through (application, pet, `/assign`), mark one and mark all read, state kept after reload.
- Settings saved through the UI; Admin and reviewer read only (PUT 403); client shows name and contacts.
- Fee change: old application unchanged, stale fee gets 409, new fee shown, resubmit records it. Closed district: 400 on
  pay, closed screen. si/ta: no overflow or raw keys (copy still needs a native review).
- Root lint, typecheck, test:unit (backend 359, client 44, admin 47) and build pass. `test:e2e` was not run.

Settings were restored (no `Setting` row, as before). Left in the dev database: two clients "Qa F7 Owner A/B" with their
pets and applications, three deactivated `f7qa.*@test.lk` admins, and the notifications these runs produced (seeded
admins have some too).

QA should try:
- The same flows as above, plus `test:e2e`.
- Loading, error and retry states of the panel and Settings (not forced in this run).
- Keyboard use of the panel.

Limits to know:
- Staff get one expiry notice per expiring licence (up to the 100 soonest), created when they open the list; with many
  licences expiring these can push other notices out of the newest 50.
- A "needs assignment" notice stays after the application is assigned again.

Open questions, answered for this feature (product can reopen): species pricing, notification preferences, a notice
when the applicant answers, staff approve/reject notices and the roles table are all out of scope.

## QA

**PASS** (round 2, rebuilt stack, volumes kept). The five round 1 defects are fixed. No feature code changed by QA,
nothing committed.

### Round 1 defects, retested (`tests/client/f7-defects.spec.ts`)
1. Header: names of 28, 67 and 100 characters saved for real stay inside the header, at most two lines, at 1024,
   1280 and 1440 in en/si/ta (`header-<length>-<width>-<lang>.png`). Fixed.
2. Escape returns focus to the bell in both apps at 390 and 1440: from the bell, from a list item, and after "Mark all
   read" removes itself. Focus already moved elsewhere is left alone. Fixed.
3. Unit flake: root `test:unit --force` 5 of 5, then admin 20 of 20 and client 15 of 15. Fixed.
4. Phone: `-------`, `()()()()`, fewer than 7 digits and 21 characters give 400; valid forms and empty save. Fixed.
5. Email: `a@b.c`, `x@localhost`, spaces, double dots and similar are refused on the field (nothing sent) and by the
   API; `a@b.co`, `o'neil+x@sub.example.lk` and empty save. Fixed.

Open for the user: the header search box is dead (below). It predates f7 and is not part of this verdict.

### Admin menu walk (Super Admin, once each)
Dashboard, Applications, Pet Registry, Owners, Reports, Assign Requests, Users & Roles and Settings all load from the
real API; no mock data file or import is left in either app.
- **Dead: the header search "Search applications, pets, owners…"** (`components/shell/TopBar.tsx`, shown from 1280 on
  every page). Typing and Enter do nothing and no request is sent. It predates f7.

### Verified
- Recipients and scope: every event in the table reached the listed people only; reviewers see nothing unassigned,
  lose count, list and mark-read (404) on reassignment; another client sees nothing; payload is ids, number and pet
  name. A demoted Admin keeps licence-expiry notices, which a reviewer may see anyway (pet route 200).
- No duplicates: 5 parallel submits, assigns (one 200, four 409), request-info and reject, 12 parallel expiry reads
  and 8 parallel deadline reads each gave one notice.
- Read state: per user, idempotent, kept after reload, 404 for others, 401/403, `limit`/`page` 400.
- Settings: PUT only Super Admin (403/401), invalid bodies 400 with nothing stored, UI validation, read only for
  Manager and Reviewer.
- Fee: recorded fee unchanged, stale fee 409 with no application, notice or file, UI reloads the new fee and the
  second submit records it, closed district 400 and closed screen.
- Loading, error, retry and empty (bell, settings, apply fee); bell panel by keyboard (open, Tab, activate, Escape).
- 320, 390, 768, 1024, 1440 in en/si/ta with long names: client home, panel, apply step 2, closed-district screen,
  admin settings and panel: no page scroll, panel inside the screen, no console errors. si/ta locale files
  have the same keys as en.
- Design (`design-*.png`): Settings follows Organisation details, Districts and Fee schedule. Differences: 25
  districts, fees by licence length instead of species, no renewal or transfer, no roles table, subtitle in the body.
  Client home: "Need help?" is green (design: orange) and also on mobile; no "Renew now" wording. The web design's
  "Application status" table is not on the home page (not part of f7).

### Gates (round 2)
`lint --force`, `typecheck --force`, `build --force` pass. `test:unit --force` 5 of 5 (backend 365, admin 51, client
47; the FE note has the two app counts swapped). `test:integration` 10/10 on a scratch database (dropped), no schema
drift. `test:e2e` with `QA_F0` to `QA_F7`, `--workers=1`: **130 of 130** in one run (21.8 min). Prettier warns on
`tests/client/f0-login.spec.ts`, not touched.

### Test changes
New `tests/client/f7*` and `f2-bells.fixture.ts`; `f2-pets-bells` and `f2-pets-video` use a fixed notification list;
`f2-pets-retest` drops the mock-notification checks (covered by f7); `QA_F7` added to `global-setup.ts` (restarts the
backend to reset rate limits); `apps/admin/src/pages/InsightPages.spec.tsx` mocks the notification request. Round 2
added `f7-defects` and `f7-closed`, made `f7-states` expect focus on the bell, and dropped the `a@b.c` server-refusal
step from `f7-settings-ui`.

### Data
No `Setting` row (as before); only the seeded admin is active. The runs added test clients, pets, applications,
notifications and deactivated `f5qa.*` admins to the dev database. Earlier `qa-artifacts` folders were restored.

Not covered: si/ta wording (needs a native reader), real devices, other browsers, screen readers.

Artifacts in `qa-artifacts/f7-notifications-settings/`: `video.mp4` (19 s), `video.webm`, screenshots from round 2
(`design-*.png` are renders of the unchanged design). Round 1 evidence, including the header defect, is in
`qa-artifacts/f7-notifications-settings-round1/`.
