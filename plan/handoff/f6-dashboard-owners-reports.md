# f6-dashboard-owners-reports

Design screens (ref-doc/Design.html): admin Dashboard, Owners, Reports.

## Scope
- Dashboard: real counts (pets, active licences, pending applications, revenue this month), recent applications, real navigation badges.
- Owners: paginated client list with search and district filter, pet counts, status; detail only if the design has one.
- Reports: summary, monthly applications vs approved, by district, date range as the design shows; export only if the design shows it.
- Notifications and Settings are f7.

## Rules
- All figures are computed by the server from real data. Define each one (and its timezone, Asia/Colombo) in this handoff.
- Revenue comes from mocked payments: label it as test data when the payments are mock.
- Follow the f5 permission table; extend it for these routes and record it. Owner personal data (NIC, phone, email) is only for roles that need it. Reviewers must not learn about applications not assigned to them.
- Never return password, token or OTP data. Exports must be safe against spreadsheet formula injection.
- Delete mock JSON nothing imports.

## Acceptance
1. Figures match the database for a known set of data, including empty states.
2. Owners search, filter and paging work.
3. Each role sees only what the table allows (403 otherwise).
4. en/si/ta, admin layouts. `pnpm lint`, `typecheck`, `test:unit`, `build`, `test:e2e` pass.

## API contract
Types: `packages/types/src/insights.ts`. All routes need an admin Bearer token (client token 403).

| Route | Input | Success |
|---|---|---|
| `GET /api/v1/admin/dashboard` | - | 200 `AdminDashboard` |
| `GET /api/v1/admin/owners` | `AdminOwnerQuery` (`search`, `district`, `status`, `page`, `limit` max 50) | 200 `PaginatedResponse<AdminOwner>` |
| `GET /api/v1/admin/reports` | - (any query parameter is ignored) | 200 `AdminReport` |

Design: only Dashboard is drawn. Owners and Reports are nav entries without screens, so their shape follows the
existing admin pages. No owner detail, no date range, no export (none is drawn or built; so no CSV formula risk).

### Permissions (extends the f5 table)
| Route (`/api/v1/admin/...`) | SUPER_ADMIN | ADMIN | MODERATOR |
|---|---|---|---|
| `dashboard` | all figures | all figures | pending and recent: only assigned to them; revenue `null` |
| `owners` | yes | yes | 403 |
| `reports` | yes | yes | 403 |

Constants for hiding UI: `OWNER_ROLES`, `REPORT_ROLES`. Reviewers get no owner list (NIC, phone, email of every
client) and no totals that include other people's applications. Pet counts stay visible: they can read the registry.

### Figures
Time is Asia/Colombo (UTC+05:30, no DST). A month or year runs from local midnight on its first day up to, not
including, the next one (March 2027 = `2027-02-28T18:30Z` to `2027-03-31T18:30Z`). Money is whole rupees.

| Field | Definition |
|---|---|
| `registeredPets` | All pets (same total as Pet Registry). |
| `activeLicences` | Pets whose licence expiry date is today (Colombo) or later; includes "expiring soon". |
| `pendingApplications` | Applications with status `PENDING` (not `INFO_REQUIRED`), in the admin's scope. |
| `revenueThisMonth` | Sum of the fee of every application paid this month, whatever its outcome (no refunds exist). |
| `revenue.testData` | True if any payment in the sum is mocked. Label it as test data. |
| `recentApplications` | The 5 newest by submission, any status, in the admin's scope. |
| `totalApplications` / `approved` | All time; all applications / those `APPROVED`. |
| `averageProcessingDays` | Mean of decision time minus submission time over `APPROVED` and `REJECTED`, in days, 1 decimal; `null` if none. |
| `revenueYearToDate` | As monthly revenue, for the current calendar year. |
| `monthly` | Last 6 months including the current one, oldest first, zeros included. `applications`: submitted that month. `approved`: how many of those are approved now (never more than `applications`). |
| `byDistrict` | All-time applications by the district where the pet is kept; only districts with any, largest first. |

Owners: clients who finished registration. `district` is the profile address. `petCount` is all their pets.
`status` is `ACTIVE`/`INACTIVE` from the account's `isActive`. `search` is a case-insensitive substring of name,
NIC, email or phone. Newest registration first.

Nav badges need no new route: Applications = `counts.PENDING` of `GET admin/applications?limit=1`;
Assign = the existing unassigned total.

## BE
Built (no migration, no schema change):
- `modules/insights` (dashboard, owners, reports services; Colombo periods; revenue) and
  `modules/admin/{dashboard,owners,reports}` controllers. `packages/types/src/insights.ts` (new).
- `today()` in `pets/pet-status.ts` now accepts an optional `now`.

Verified: backend typecheck, lint, 313 unit tests (new specs failed first). `test/f6-figures.integration.spec.ts`
checks the figures and month/year boundaries against a real database inside a rolled-back transaction; all 7
integration tests pass on scratch `petlanka_f6` in `postgres_test`. Backend container rebuilt (volumes kept): as
Super Admin, pets, active licences, pending, month revenue and owner total match SQL on the dev database.
Reviewer, Manager-only and client-token cases were checked by unit specs, not live. Apps not built or tested.

FE notes:
- There is no application type (only new licences): drop the dashboard "Type" column.
- Owners have no display number: drop the mock `ID` column. District filter: use `districts` from types (the mock
  list has "Negombo", which is not a district and gets 400).
- Hide Owners/Reports menu items and routes by `OWNER_ROLES`/`REPORT_ROLES`; hide the revenue card when `null`.
- Label revenue as test data when `testData`. `averageProcessingDays: null` needs a dash; `monthly` can be all
  zeros (guard the chart's divide by max) and `byDistrict` empty.
- `monthly.month` is `YYYY-MM`; format it per language. Group small districts into "Other" if wanted.
- Once wired, delete `apps/admin/src/data/{dashboard,owners,reports}.json` and `types/{dashboard,owner,report}.ts`
  where unused. `navBadges` in `navGroups.tsx` also reads `dashboard.json` (see contract above). Nothing is
  unimported today.

Open questions:
- Owners and Reports are not drawn in the design. No date range or export was built. Wanted?
- Revenue counts payments of rejected and closed applications, since nothing is refunded. Confirm.
- Manager sees owners' NIC, phone and email, like Super Admin; Reviewer gets no owner list or reports. Confirm.
- No new indexes: reports scan the application table. Add `createdAt`/`paidAt` indexes if it gets large.

## FE
Screens (admin): Dashboard (design layout; no Type column; "View all"/"Review" are links), Owners (no ID column;
email under the name; districts from types), Reports (same layout). All have loading, error and empty states.
Routes: `/`, `/owners` (`OWNER_ROLES`), `/reports` (`REPORT_ROLES`); other roles are redirected to `/` and do not
see the menu items. Reviewer dashboard has no revenue card.
Calls: `services/api/insights.ts`. Nav badges (`hooks/useNavBadges.ts`): Applications = `counts.PENDING`, Assign =
unassigned `total`; hidden at 0; refreshed on navigation and after assigning.
Revenue: "Rs. 7,500", millions compact ("1.84M"); labelled as test data when `testData`.
Also: `formatMonth` added to `@petlanka/i18n`; mock dashboard/owners/reports JSON and types deleted
(`notifications.json` stays).
Open questions: none new. Not checked against the live API or in a browser (Integrator).

QA minor defects 1, 2 and the title half of 3 fixed (CSS only): all admin `th` are capitals (`index.css`) and so is
`StatusBadge`, as the design draws every list; recent applications use tighter cells below 1280 so Status and Review
show at 768 to 1279; the top bar title wraps instead of truncating, and the header search and admin name now appear
from 1280 (design is 1440). Checked in Chromium on the dev server with a mocked API (long names), en/si/ta at
390/768/834/1024/1280/1440 on `/`, `/pets`, `/users`, `/assign`. District names in si/ta are unchanged.

## Integration
Stack rebuilt with `docker compose up -d --build --wait` (volumes kept). Checked in the built-in browser against the
live API as Super Admin, Manager and Reviewer; permission and query cases also by direct API calls.

Wired: nothing new. `services/api/insights.ts` matches the contract; no request or response mismatch. The dashboard,
owners and reports mock JSON is gone (`notifications.json` stays for f7).

Fixed (admin app):
- A long owner name collapsed the name column to about 100px at 390, giving very tall rows. Name (Owners) and
  applicant/pet (Dashboard) cells now keep a minimum width; the table scrolls inside its card as before.
- Pagination arrows had no accessible name (`common.pagination.previous`/`next` added in en/si/ta) and the current
  page was not marked (`aria-current`).

Verified:
- Figures equal SQL on the dev database: pets 1450, active licences 205, pending 928, month and year revenue
  4,276,100 (test data), applications 1465, approved 198, average 0.0 days, monthly, by district, owners 733,
  badges 928 and 1055 (unassigned).
- Reviewer: dashboard shows only their 2 assigned applications, no revenue (`null`); no Owners, Reports, Assign or
  Users menu items; those URLs redirect to `/`; API 403 for owners and reports. Manager: Owners and Reports, no
  Users. Client token 403 and no token 401 on all three.
- Owners: search (name, email, phone), district, status, empty result, paging to the last page, `%` and `_` taken
  literally, `limit=51` and a non-district give 400.
- en/si/ta at 390 and 1440 on the three screens: no page overflow. 80-character names with real data on Owners;
  on the Dashboard by replacing the cell text in the page.
- Root `lint`, `typecheck`, `test:unit` (client 39, backend 313, admin 44), `build` pass. `test:e2e` not run.
- Not checked live: error states (covered by unit tests); an inactive owner (the dev data has none).

Open questions, resolved as built (change if the product owner disagrees):
- No date range or export: neither is drawn.
- Revenue includes fees of rejected and closed applications, since nothing is refunded.
- Manager sees owners' NIC, phone and email; Reviewer gets no owner list or reports.
- No new indexes for now.

QA should try:
- The same flows with fresh accounts (the `f6qa.*@test.lk` ones are deactivated); an inactive owner; the backend
  stopped, for the error messages; average processing time with decisions days apart (dev data gives 0).
- Unchanged: district names are English in si/ta; the top bar title truncates in Tamil at 390; the Owners table
  scrolls sideways at 390; the notification badge is still mock (f7).

Dev data added by this run: two deactivated admin accounts and one unverified client (`f6qa.client.*@test.lk`, not
listed as an owner). Two pending applications were assigned to the test reviewer and returned to unassigned.

## QA

**PASS** (re-run after the capitals, table and top bar change). No blocking defect. No feature code changed by QA,
nothing committed.

Re-run on the rebuilt stack (volumes kept):
- 11 admin pages at 390, 768, 834, 1024, 1279, 1280, 1440 in en/si/ta with long names: no page scroll, title inside
  the header and not cut, every `th` in capitals, header search and name/role only from 1280, no console errors.
  From 768 the recent applications table hides nothing (Status and Review on screen).
- Super Admin, Manager, Reviewer at 390x600, 768, 844x390, 1024 and 1279: each sees only its menu entries (burger
  below 1024), Log out is reachable, goes to `/login` and clears the token.
- `lint --force`, `typecheck --force`, `test:unit --force` twice (client 39, backend 313, admin 44), `build --force`
  pass. `test:e2e` with `QA_F0` to `QA_F6`, `--workers=1`: **113 passed** (18.0 min). No older spec needed a change.

Figures (checked against own SQL and a known data set):
- Dev database, Postgres doing the Asia/Colombo conversion: all dashboard figures, the 5 recent applications, report
  summary, monthly, by district and owner total are equal.
- Known set on a throwaway backend and database (removed afterwards): rows 1 ms before and at the Colombo year, window
  and month starts fall on the right side; active licences count today and tomorrow, not yesterday; average 3.5 days
  from 2 and 5 day decisions; year revenue 254, month 224; `Rs. 1.84M`; no test-data label without mocked payments.

Also verified:
- Empty database (zeros, dash, empty messages); loading and error states (500 and no response) in en/si/ta.
- Owners: name, email, NIC, phone, case and spaces; `%`, `_`, quotes literal; status (incl. an inactive owner),
  district, combined; 3 pages without repeats; search from page 3 returns to page 1; unverified sign-up not listed;
  bad `limit`, `page`, `district`, `status`, unknown or repeated parameters, NUL and long search give 400.
- Roles: Super Admin and Manager see all three. Reviewer: only their 2 applications, pending 2, no revenue, no
  applicant contact data in the response, no Owners/Reports/Assign links or calls, URLs redirect to `/`, API 403.
  Client token 403, no token 401. No password, token or OTP fields in the owner list.
- 390, 768, 834, 1024, 1440 in en/si/ta with 80-character names: no page scroll, no clipped name, no console errors.
- Dashboard against the design: same layout, cards, table and links; Type column dropped as recorded.

Checks of the first run: `lint --force`, `typecheck --force`, `test:unit --force` three times (client 39, backend 313, admin 44),
`build --force`, `test:integration` 7/7 (scratch database) pass. `test:e2e` with `QA_F0` to `QA_F6`, `--workers=1`:
**111 passed** (14.7 min). The f6 specs were then split to keep files under 200 lines and formatted; they passed
again, 12/12.

Defects: none blocking. Minor, not changed (the earlier capitals, table and truncated title items are fixed):
1. Sign-out as Super Admin or Manager sends one more `GET admin/applications?limit=1` with no token: 401 and a console
   error. `useNavBadges` runs again when `clearAuth` turns `canAssign` false. Reviewer is not affected.
2. Below 1280 the signed-in name and role are shown nowhere, only the initials (before: from 1024 they showed).
3. At 390 long Tamil titles break inside a word (Pet Registry, Assign Requests, Applications); Users & Roles takes
   three lines and fills the header height.
4. District names are English in si/ta; same-day decisions show "0 days" (dev data).

Not covered: Sinhala and Tamil wording (needs a native reader), real devices, other browsers, screen readers. The
live licence-expiry check ran while the UTC and Colombo dates were the same.

Test changes: new `tests/e2e/tests/admin/f6-insights*` (`-shell` covers pages, menus and sign-out; `QA_F6=1`; starts its own backend on port 3106 and database
`petlanka_qaf6` in `postgres_test`, removes both); `QA_F6` added to `global-setup.ts`. The seeded figures assume a
current month of July or later. The full run added the usual e2e test data to the dev database; only the seeded admin
is active.

Artifacts in `qa-artifacts/f6-dashboard-owners-reports/`: `video.mp4` (23 s), `video.webm`, screenshots
(`<screen>-<width>-<lang>`, `menu-<role>-<width>`, `empty-*`, `error-*`, `owners-search`, `dashboard-reviewer`),
all taken in this re-run. Earlier evidence folders are
unchanged (restored after the run).

## FE (lead): sign-out 401
`useNavBadges` no longer requests once the token is gone.
