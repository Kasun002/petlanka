# f5-assign-users

Design screens (ref-doc/Design.html): AdminAssign, AdminUsers.

## Scope
- Users: list, filter and search admin accounts; add, edit role and district, deactivate and reactivate. No email delivery exists: if an initial password is needed, the server generates it, shows it once to the Super Admin, and only its hash is stored.
- Roles: map the design's roles onto the existing `RoleName` (SUPER_ADMIN, ADMIN, MODERATOR) with the smallest additive change; record the permission table in this handoff and enforce it on every admin route (including f2 pets and f4 review).
- Assign: assign and reassign pending applications to an officer, with workload counts; officers see what is assigned to them as the design shows.
- Dashboard, Owners, Reports are f6; notifications and Settings are f7.

## Rules
- Only Super Admin manages accounts. Nobody changes their own role or deactivates themselves; the last active Super Admin cannot be removed.
- Deactivation or role change takes effect immediately, including for already issued access and refresh tokens.
- Permissions are enforced on the server; the UI only hides what the role cannot do.
- Passwords and hashes are never logged or returned (except the one-time generated password).

## Acceptance
1. Super Admin adds a user, who can sign in; edit and deactivate work.
2. Each role can do exactly what the permission table says (403 otherwise).
3. Applications can be assigned and reassigned; only to an active, eligible admin; concurrent assignment does not lose data.
4. en/si/ta, admin layouts. `pnpm lint`, `typecheck`, `test:unit`, `build`, `test:e2e` pass.

## API contract
Types: `packages/types/src/admin-user.ts` (new), `application-review.ts` (changed), `auth.ts` (`JwtPayload.ver`).

Roles (no enum change): `SUPER_ADMIN` = "Super admin", `ADMIN` = "Manager", `MODERATOR` = "Reviewer".
Every active admin of any role can be assigned applications.

### Permission table
All routes need an admin `Authorization: Bearer` token (client token 403).

| Route (`/api/v1/admin/...`) | SUPER_ADMIN | ADMIN | MODERATOR |
|---|---|---|---|
| `auth/login`, `auth/refresh`, `auth/logout` | yes | yes | yes |
| `users` (all five routes) | yes | 403 | 403 |
| `assignments`, `assignments/reviewers` | yes | yes | 403 |
| `applications` list, detail, documents | all | all | only assigned to them (else 404) |
| `applications` approve, reject, request-info, notes | all | all | only assigned to them (else 404) |
| `pets` list, detail | yes | yes | yes |

`health` is public. Constants for hiding UI: `MANAGE_USERS_ROLES`, `ASSIGN_ROLES`.

### Routes
| Route | Input | Success |
|---|---|---|
| `GET /api/v1/admin/users` | `AdminAccountQuery` | 200 `PaginatedResponse<AdminAccount>` |
| `POST /api/v1/admin/users` | `CreateAdminAccountBody` | 201 `CreatedAdminAccount` |
| `PATCH /api/v1/admin/users/:id` | `UpdateAdminAccountBody` | 200 `AdminAccount` |
| `POST /api/v1/admin/users/:id/deactivate` | - | 200 `AdminAccount` |
| `POST /api/v1/admin/users/:id/reactivate` | - | 200 `AdminAccount` |
| `GET /api/v1/admin/assignments/reviewers` | - | 200 `Reviewer[]` |
| `POST /api/v1/admin/assignments` | `AssignApplicationsBody` (1 to 50) | 200 `AssignApplicationsResponse` |

- `GET admin/applications` also takes `assignee`; items and detail carry `assignee`. The Assign screen's queue is
  `?assignee=unassigned` (its `total` is the nav badge). Reassign with the same POST and the current assignee as
  `previousAssigneeId`. A reviewer's list and `counts` hold only their own.
- Deactivating, or changing a role, ends every session of that account at once (next request 401, sign in again).
  Name and district changes do not. Deactivating also returns their open applications to unassigned.
- Errors: 400 invalid input, or assignee unknown or inactive; 401 session ended; 403 not allowed by role, changing
  own role or deactivating yourself; 404 unknown user or application; 409 email already used, application not open,
  or assignment changed since it was read (reload).

## BE
Built:
- Migration `20261229400000_admin_assignment` (additive): `Admin.district`, `lastActiveAt`, `tokenVersion`;
  `Application.assigneeId` (indexed, FK to `Admin`). No enum or data change; seeded admins and their current tokens
  keep working (a token without `ver` counts as version 0).
- `modules/admin/users` and `modules/admin-users` (accounts); `modules/admin/assignments` and
  `applications/assignment.service.ts`; reviewer scope in `applications/application-scope.ts`.
- `JwtStrategy` reads the admin row on every admin request (active, role, `tokenVersion`).
- `RolesGuard` now also reads class-level `@Roles`; before, the one on `admin/applications` was ignored.
- Last Super Admin: every account write locks the active Super Admins and requires the caller to be one of them.
  With no self demotion or deactivation, one always remains; the loser of a race gets 403.
- Assignment: conditional update on `previousAssigneeId` (409 when stale), assignee rows locked until commit.

Verified: backend typecheck, lint, 276 unit tests (new specs failed first). `test/f5-concurrency.integration.spec.ts`
runs against a real database (scratch `petlanka_f5` in `postgres_test`); it fails when the row locks are removed.
`test:integration` passes 6/6 with `JWT_SECRET` set. Root `build` passes. Live on the rebuilt backend container
(volumes kept): permission table, assign and stale assign, reviewer scope, self-change 403, immediate revocation of
access and refresh tokens, deactivation freeing assignments. `test:e2e` not run.

FE notes:
- Root `typecheck` fails until `apps/admin/src/test/applicationFixtures.ts` has `assignee` (detail and list items).
- Replace the mock `AdminRole` (`OFFICER`) with `RoleName`; labels Super admin, Manager, Reviewer (en/si/ta).
  Show menu items by `MANAGE_USERS_ROLES` and `ASSIGN_ROLES`.
- Show `initialPassword` once after creating a user; it cannot be fetched again.
- A 401 can now arrive mid-session (deactivated or role changed): refresh fails too, so go to login.
- A reviewer's `applications/:id` is 404 once reassigned.
- The design's "Invited" / "Resend" do not exist (no email); `lastActiveAt: null` means never signed in.
- Smoke-test leftovers in the dev database: two deactivated `F5.*@Test.lk` accounts.

Open questions:
- Super Admin and Manager can also review, and can be assigned (the design's workload lists both). Confirm.
- Reviewers can read the whole pet registry, as before. Confirm.
- There is no password reset or change: a lost initial password means creating another account. Add one?
- The design shows two districts per person in the workload card; an account has one district.

## FE
Screens (apps/admin):
- `/users` (`MANAGE_USERS_ROLES`): role cards, search and role/district/status filters, server pagination, add, edit,
  deactivate (confirmed) and reactivate. Own row: no deactivate, role locked. Initial password is held in component
  state only, shown in a dialog that closes only by its button. No "Invited"/"Resend"; "Invite user" is "Add user".
- `/assign` (`ASSIGN_ROLES`): unassigned queue with checkboxes, "Assign selected" (one page, up to 10), per-row
  assign; reviewer workload. Reassign: click a person in the workload card, then use the Pending / Info required tabs.
- Shell: Users and Assign menu items hidden by role (and the routes redirect to `/`); Assign badge is the real
  unassigned total; top bar shows the role label.
- Session end (401 and refresh rejected) goes to `/login` through the existing interceptor; covered by a test.
- Shared UI: `Modal` (dialog role, close label, scrolls, `dismissable`), `SelectInput` (no overflow),
  `common.close` added in packages/i18n. Mock `OFFICER` types and JSON removed; fixtures have `assignee`.

API wiring: `services/api/adminUsers.ts`, `services/api/assignments.ts` and the existing `applications.ts` call the
contract routes directly. Users and Assign have no mock data left, but were tested only against mocked services, not a
running backend. Still mock (other features): Applications nav badge and dashboard (`data/dashboard.json`),
notifications, owners, reports, settings.

Not done: no visual check in a browser at 390 or 1440 (Design.html has only 1440 for these screens). Sinhala and Tamil
copy needs a native review.

Questions:
- `AdminApplicationQuery` cannot ask for "any assignee" or two statuses, so reassigning is per reviewer and per status.
- The design shows two districts per reviewer; the account has one, so one is shown.
- Settings stays visible to every role (not in the permission table, mock until f7). Confirm.

### QA defect fixes (FE)
1. Dialogs: `hooks/useDialogFocus.ts`, used by the shared `Modal`: initial focus, Tab trap, focus restored on close.
   `[data-autofocus]` picks the initial control (Cancel on Approve and Deactivate, the reason on Reject). The
   one-time password dialog focuses its panel, so neither Enter nor Escape closes it. Focus is not restored when
   the control that opened the dialog is gone (list reloaded after a save or assignment).
2. Users: an emptied later page goes back to the last page that exists.
3. Assign: a reviewer who already has every selected application is not offered.
4. Users table: below `xl` (1280) each row is a labelled card, so no sideways scroll; from `xl` it is the table, with
   name and email minimum widths and stacked actions.

Tests were added first and failed (`Modal.spec.tsx`, two in `StaffPages.spec.tsx`). 1 and 4 checked in real
Chromium on the live stack (temporary spec, removed): en/si/ta at 390, 768, 1024, 1279, 1280, 1440 with the long
names: no page or table overflow, actions visible; dialog focus in en and ta (password dialog with a stubbed create,
so no account was made). Root `lint`, `typecheck`, `test:unit`, `build` pass. Seen, not changed: the top bar title
truncates in Tamil at 390 and 1024.

### Sign-in rate limit (FE)
`LoginPage` branches on the status only: 429 "too many attempts, try again in a few minutes", 401 the credentials
message, anything else (including no response) a generic one. en/si/ta; covered by `LoginPage.spec.tsx`.

## Integration
Stack rebuilt with `docker compose up -d --build --wait` (volumes kept, no pending migration). Checked in the
built-in browser against the live API; permission and validation cases also by direct API calls.

Wired: nothing new. `adminUsers.ts`, `assignments.ts` and `applications.ts` match the contract; no request or response
mismatch found. `users.json` and `assign.json` are deleted; `dashboard`, `notifications`, `owners` and `reports`
JSON are still imported (f6/f7).

Fixed (admin app):
- Review notes on an application reassigned away said "Something went wrong"; now the 404 message, reworded in
  en/si/ta to "no longer available, may have been reassigned".
- Assign: after reassigning (or a 409) the reviewer view jumped back to Pending; the tab is now kept.
- The Assign badge was stale after deactivating someone who had open applications.

Verified:
- Super Admin: add, duplicate email, one-time password, first sign-in of each new account, edit district, filters,
  own role locked, deactivate (dialog) and reactivate.
- Manager: no Users menu, `/users` redirects, assign three, reassign, stale assignment gives 409 and a reload.
- Reviewer: no Users or Assign, list holds only their own, another's detail is "not found" (API: detail and all four
  actions 404), notes, approve, reject, request info, save after reassignment.
- Deactivated while signed in: next request 401, refresh 401, login screen; sign-in then refused. Their open
  applications return to unassigned. Role change revokes access and refresh; a district edit does not.
- Long names at 1440 and 375 (no page overflow); Users and Assign in Sinhala at 375. Tamil not viewed.
- Root `lint`, `typecheck`, `test:unit` (client 39, backend 276, admin 29), `build` pass. `test:e2e` not run.

Open questions, resolved as built (change if the product owner disagrees):
- Super Admin and Manager can review and be assigned. Reviewers can read the pet registry. Settings is visible to all.
- One district per account. Reassigning stays per person and per status.
- Not added, needs a product decision: password reset/change, and a rate limit on admin sign-in.

QA should try:
- The same flows end to end; create fresh accounts (the `f5qa.*@test.lk` ones are deactivated).
- Minor, not changed: at about 1024px the Users table scrolls sideways to reach Edit/Deactivate; a person's view opens
  on Pending even if all their work is "Info requested"; a forced sign-out does not say why.
- The Applications nav badge (6) is still mock data.

Dev data changed by this run: `PL-APP-2026-00835` approved, `00834` rejected, `00832` info requested (now unassigned);
`00858` is still assigned to the seeded Super Admin (there is no unassign); `00833`, `00857`, `00859` are unassigned
again, `00857` to `00859` as info requested as they already were.

## QA

**PASS** (round 3, admin sign-in limits). No blocking defect. No feature code changed by QA, nothing committed.

Verified live on the rebuilt stack (volumes kept):
- Account lock: five wrong passwords give 401, the sixth 429 with the documented body and no `Retry-After`, also
  for the right password and another letter case. Other accounts and the open session and refresh are unaffected.
- Self-expiry: still 429 at 295 s, sign-in 201 at 303 s; attempts during the lock did not extend it.
- Concurrency: 30 parallel wrong guesses (mixed case), existing and unknown email: exactly 5 x 401, 25 x 429.
  10 parallel correct sign-ins all 201.
- No existence leak: existing, unknown and deactivated emails give the same status, body and headers (apart from
  date and per-IP counters) over seven attempts; median time 59 ms existing, 59 ms unknown.
- Success resets the count (three rounds of four failures then success); 400 input is not counted.
- Browser, en/si/ta at 390 and 1440: 401, 429 and generic (500, 400, no response) messages; no overflow.
- Per-IP limit on throwaway backend containers (removed afterwards): unset = 20, then 429 with `Retry-After: 900`;
  a spoofed `X-Forwarded-For` does not get round it; successful sign-ins count; refresh and client OTP unaffected.
- Seeded admin signs in (201) after all runs. Only the seeded admin is active.

Checks: `lint --force`, `typecheck --force`, `test:unit --force` (client 39, backend 286, admin 37),
`build --force`, `test:integration` 6/6 pass. `test:e2e` with `QA_F0` to `QA_F5`, `--workers=1`: **99 passed in one
run** (13.0 min). Default `test:e2e`: 4 passed, 95 opt-in specs skipped. Permission, account, assignment, dialog and
layout checks of rounds 1 and 2 are part of that run.

Notes (not blocking):
- `ADMIN_LOGIN_IP_LIMIT=` set but empty means a limit of 0: every admin sign-in is 429. Unset is fine (20).
- As documented by BE: anyone who knows an admin's email can keep it locked; counts are in memory; a reverse proxy
  needs `trust proxy`.
- From round 2: the top bar title truncates at phone and tablet widths in si/ta.

Not covered: Sinhala and Tamil wording (needs a native reader), real devices, other browsers, screen readers,
behaviour behind a proxy.

Artifacts in `qa-artifacts/f5-assign-users/`: `video.mp4` (21 s), `video.webm`, screenshots (including
`*-login-429-*`, `*-login-error-*`). Earlier evidence folders are unchanged (restored after the run).
Specs: `tests/e2e/tests/admin/f5-assign*.ts` (`QA_F5=1`), new `f5-assign-limit.spec.ts`.

## BE: admin sign-in limits
`POST /api/v1/admin/auth/login`:

| Limit | Value | 429 body | `Retry-After` |
|---|---|---|---|
| Per account (email, any case, existing or not) | 5 failures in 5 minutes | `{"statusCode":429,"message":"Too many attempts, try again later"}` | no |
| Per IP (every request, successful too) | `ADMIN_LOGIN_IP_LIMIT`, default 20 per 15 minutes | `{"statusCode":429,"message":"ThrottlerException: Too Many Requests"}` | yes (seconds; not readable cross-origin) |

- The account window starts at the first failure and is not extended by further tries, so a lock ends within
  5 minutes, also for the right password. A successful sign-in clears the count. Attempts are counted before the
  password check, so parallel guesses cannot pass the cap.
- Unknown, deactivated and wrong-password sign-ins answer the same 401, and each does one bcrypt comparison.
- Known limits: counts are in memory (a restart clears them; one instance only). Someone who knows an admin's email
  can keep that account locked by repeating 5 failures every 5 minutes; one address has 20 requests per 15 minutes
  by default. Behind a reverse proxy the per-IP limit needs `trust proxy`, as for OTP.
- `.env.example` sets `ADMIN_LOGIN_IP_LIMIT=1000` for local E2E runs; the per-account limit is not configurable.
  E2E: successful logins never lock an account. A spec that sends wrong passwords should use its own made-up
  account, not the seeded admin (5 failures block it for 5 minutes; `docker compose restart backend` clears it).
- FE: on 429 from login, show "Too many attempts, try again in a few minutes" instead of the credentials error.
  Both cases need only the status.

## BE (lead): empty IP limit
An empty or invalid `ADMIN_LOGIN_IP_LIMIT` now means the default 20 instead of 0.
