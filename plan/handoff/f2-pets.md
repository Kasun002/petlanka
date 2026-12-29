# f2-pets

Design screens (ref-doc/Design.html): Home, MyPets, PetDetail, WebHome, WebMyPets, WebPetDetail, PetRegistry.

## Scope
- Pet (and the licence data those screens show) in Prisma, with a migration and made-up seed pets owned by seeded test clients.
- Client: list own pets and read one. Admin: paginated registry with search and filters, and pet detail.
- Client Home, MyPets, PetDetail and admin PetRegistry, PetDetail use the API instead of pet mock data.
- Pets are created by the application flow in `f3-apply`; no create or edit pet API here. Applications and notifications stay mock until f3, f4 and f7.
- Carried over, needed for role-guarded admin routes: admin token refresh drops `role`, and the admin axios interceptor can hang on a failed refresh (the client one was fixed in f1; reuse that approach).

## Acceptance
1. A client sees only their own pets; another client's pet id returns 404.
2. An admin sees all pets with working search, filters and pagination; client tokens are rejected.
3. Admin routes still work after a token refresh.
4. Clients and admins with no pets see an empty state; loading and error states exist.
5. New text exists in en, si and ta. `pnpm lint`, `typecheck`, `test:unit`, `build`, `test:e2e` pass.

## API contract
Types: `packages/types/src/pet.ts` (`Pet`, `AdminPet`, `PageQuery`, `AdminPetQuery`, `PET_SPECIES`, `PET_STATUSES`).
All need `Authorization: Bearer`.

| Route | Query | Success |
|---|---|---|
| `GET /api/v1/client/pets` | `page`, `limit` | 200 `PaginatedResponse<Pet>`, oldest first |
| `GET /api/v1/client/pets/:id` | - | 200 `Pet` |
| `GET /api/v1/admin/pets` | `page`, `limit`, `search`, `species`, `status`, `district` | 200 `PaginatedResponse<AdminPet>`, newest first |
| `GET /api/v1/admin/pets/:id` | - | 200 `AdminPet` |

- `page` default 1; `limit` default 20, maximum 50.
- 400: invalid or unknown query parameter (empty `species`, `status` or `district` included). 401: missing or
  invalid token. 403: wrong token type (client on admin, admin on client). 404: no such pet, or (client) not yours.
- All admin roles may read pets.
- `status` is derived from the licence expiry: see `PET_STATUSES`. There is no `statusLabel`; FE builds it
  from `status` and `licenceExpiresAt`.
- `POST /admin/auth/refresh` keeps `role` and returns 401 for a deactivated admin.

## BE
Built:
- `Pet` model, migration `20261229100000_pets` (additive; CHECK keeps the four licence fields all set or all null).
  Current licence only, on the pet row.
- `modules/pets` (service, status, mapper), `modules/client/pets`, `modules/admin/pets`.
- Admin refresh reads the role from the database and refuses deactivated or deleted admins.
- Seed: safe to rerun, skipped when `NODE_ENV=production`. 12 pets (`seed-pet-00001`-`00012`) for
  `kasun.test@` (4), `amali.test@`, `ruwan.test@` (`example.com`); `nimal.test@` has none. Log in by email OTP
  (code in `docker compose logs backend`). Licence dates are set relative to the first seed, so they age.

Verified: backend 142 unit tests, typecheck, lint, build; live against the Docker stack (migration, seed rerun,
both lists and filters, 404 for another client's pet, 403 across token types, admin list after refresh).

FE notes:
- Mock values to replace: admin `INACTIVE` status (no cancel flow exists, so no such status) and `Negombo`
  (a city, not a district: use `districts` from `@petlanka/types`). Add `EXPIRES` and `PENDING` to the admin badge.
- `applicationId`, application history and "Action needed" stay mock until f3/f4.
- Admin interceptor hang on failed refresh is still to be fixed in `apps/admin`.
- Rebuild `@petlanka/types` (`pnpm --filter @petlanka/types build`) before typechecking.

Open questions:
- Species: the design offers only Dog and Cat; the API keeps the existing FE list (adds Bird, Rabbit, Other).
- "Expiring" is 30 days or fewer: inferred from the design (21 days expiring, 43 days active). Confirm.
- Design also shows pet photo, "Export list", and Download/Update/Transfer/Cancel licence: not in f2.

## FE
UI built against the contract types; not wired to the API. No new routes.
- Client: `/home` (pet section), `/pets` (web status tabs), `/pets/:id`. Admin: `/pets`, `/pets/:id`.
- Integrator: replace the bodies of `apps/client/src/hooks/usePets.ts` and `apps/admin/src/hooks/usePets.ts`
  (they read `data/pets.json`), then delete both JSON files and update `pages/PetPages.spec.tsx` in each app,
  which relies on that mock data. Return `data: null` for a 404. Ignore stale responses (admin search fires per
  keystroke). Client list is one page; ask for `limit=50`, or the tabs and counts cover only the first 20.
- Integrator: admin interceptor hang on a failed refresh is not fixed yet.
- Still mock: client notifications and application history (`ApplicationHistory.tsx`).

Open questions:
- Design shows "Action needed" (card and tab): left out until f3/f4.
- Date of Birth kept on the client detail, though the design has no such row.
- Admin registry search stays in the filter row; the design puts it in the top bar, which has its own search.

QA fix, defect 1: admin pet search now matches `%`, `_` and `\` literally (escaped in `pets.service.ts`; spec
written first). Live: `%`, `_`, `\`, `S_mba` and `S%a` return 0, `simba` returns 1. Backend 146 unit tests,
typecheck, lint, build pass. Defect 2: the API limit stays at 100 characters; the input cap is FE.

QA defects fixed (FE): admin search `maxLength` 100; si/ta top bar uses the page heading's registry name; pagination
text and pet dates are localised (`formatDate` in `packages/i18n`; own Sinhala month names because Chromium has no
si-LK Intl data); mock client notifications are generic, translated and link to `/pets`; mock admin ones name no one.
Checked si/ta in Chromium on a build with the API stubbed. `ApplicationDetailPage` (mock, English) dates unchanged.

QA defects A and B fixed (FE). A: each client header now has its own `NotificationBell` (own ref and open state);
`layouts/AppShell.spec.tsx` failed first, then passed; `test.fail()` removed from `f2-pets-retest.spec.ts` and its
keyboard workaround replaced by a mouse click (3 passed against the stack, 390 and 1440). Admin mounts one bell, no
change needed. B: the admin panel is translated (`shell.json` `notifications.*`). Seen, not fixed: at 390 the admin
panel is cut off slightly at the left edge.

## Integration
Wired: `services/api/pets.ts` + `hooks/useLoad.ts` in both apps; 404 gives `data: null`; stale responses ignored;
client list asks `limit=50`. Both pet mock JSON files deleted.
Fixed:
- Admin interceptor now matches the client one (refresh hang, session ends on a rejected refresh, `AuthContext`
  listens for it). Admin logout sends the current refresh token and waits for the call before clearing storage.
- The mock "approved" notification linked to `/pets/1`; it now links to `/pets`.

Verified on the stack: client list, detail, another client's pet (not found), empty states (nimal), refresh; admin
list, search, page 2, detail, not found, refresh, rejected refresh goes to `/login`, logout revokes the token.
Root lint, typecheck, test:unit, build pass. `test:e2e` not run.

QA: mobile 390 layouts, si/ta text, loading/error states with the backend stopped, filter combinations.
Open: notifications (mock) still name Milo/Rocky/Simba for every client; admin search has no debounce and shows
"Loading" between keystrokes.

## QA
**PASS** (targeted retest of A and B). Acceptance 1-5 pass; all earlier defects are fixed. One older header issue (C)
is open.

Checks (stack rebuilt, volumes kept)
- `lint`, `typecheck`, `test:unit` (backend 146, client 21, admin 7), `build` pass with `--force`.
- `QA_F2=1 pnpm test:e2e --workers=1`: 21 passed, 6 skipped (f0, f1). No expected failures.
- The f1 e2e set was not rerun this round (passed 8/8 in the previous one).

A and B, real mouse clicks (`f2-pets-bells.spec.ts`), client and admin, 390/768/1440, en/si/ta
- A fixed: bell opens and toggles closed, outside click closes, every item opens its route, "mark all read" clears
  the badge and keeps the panel open. No console errors.
- B fixed: admin panel is translated in si/ta.
- Admin panel is fully on screen at all three widths, including 390. Client panel is inside the viewport too.

Open
- C (low, older than f2): in Tamil the client desktop header is too wide between 768 and about 850 px. Steps: set
  Tamil, width 768, any page (`/pets`, `/profile`). Expected: header fits. Actual: page scrolls sideways by 83 px
  (31 px at 820), the bell is half off screen and the avatar fully off. en, si and 900 px and up are fine. Header
  layout and nav labels are unchanged by f2.

For product to decide
- "Renew Licence" shows only for expiring or expired pets; the design also shows it on an active licence.

Artifacts in `qa-artifacts/f2-pets/`: `video.mp4` (44 s), `video.webm`, 117 screenshots (`c-*` client, `a-*` admin,
`bell-*`). `f0-local-env` and `f1-profile` evidence is unchanged.
