# f4-review

Design screens (ref-doc/Design.html): Applications, ApplicationReview, RequestInfo, RespondRequest, WebRespondRequest, PetDetail ("Action needed").

## Scope
- Admin: paginated application list with filters and search; detail with applicant, pet, documents (download), fee and payment; approve, reject (with a reason), request more information (documents, questions, message, 3/7/14 day deadline); review notes.
- Approve issues the licence: licence number and expiry on the pet (from the licence type), so it shows as active.
- Client: "Action needed" on the pet and application; respond with documents and answers; application detail page on real data.
- Unanswered requests past the deadline close the application (decide the simplest reliable mechanism; no new infrastructure).
- Any active admin role may review; per-role permissions and assignment are `f5-assign-users`. Notifications stay mock (`f7`).

## Rules
- Status changes only along allowed transitions, enforced atomically: two admins acting at once must not both succeed.
- Record who decided and when.
- Client sees only own applications (404 otherwise); review notes are never sent to clients.
- Documents are served as downloads with nosniff; never render uploaded content inline as HTML (a `%PDF-` file containing HTML is accepted by the upload check).
- Admin decision routes reject client tokens.

## Acceptance
1. Admin approves: client sees APPROVED and the pet ACTIVE with licence number and expiry.
2. Admin rejects with a reason the client can read.
3. Admin requests information; client sees "Action needed", responds, and it returns to review with the new documents and answers.
4. Invalid transitions and concurrent decisions fail cleanly; overdue requests close.
5. Mobile and web client layouts, admin screens, en/si/ta. `pnpm lint`, `typecheck`, `test:unit`, `build`, `test:e2e` pass.

## API contract
Types: `packages/types/src/application.ts` (changed) and `application-review.ts` (new).

`ApplicationStatus` gains `CLOSED` (unanswered request past its deadline). `LicenceApplication` gains `decidedAt`,
`rejectionReason`, `infoRequests` (newest first); each `ApplicationDocument` gains `infoRequestId`, and `kind` may be
a requested-document code (`MICROCHIP_CERTIFICATE`, `STERILISATION_PROOF`, `ADDRESS_PROOF`, `PET_PHOTO`).

Transitions: `PENDING` -> `APPROVED` | `REJECTED` | `INFO_REQUIRED`; `INFO_REQUIRED` -> `PENDING` (client responds) |
`REJECTED` | `CLOSED` (deadline). `APPROVED`, `REJECTED`, `CLOSED` are final.

Admin (admin `Authorization: Bearer`, any role; client token 403):

| Route | Input | Success |
|---|---|---|
| `GET /api/v1/admin/applications` | `status`, `district`, `search`, `page`, `limit` | 200 `AdminApplicationList` (newest first, `counts`) |
| `GET /api/v1/admin/applications/:id` | - | 200 `AdminApplication` |
| `GET /api/v1/admin/applications/:id/documents/:documentId` | - | 200 file bytes (attachment) |
| `POST /api/v1/admin/applications/:id/approve` | no body | 200 `AdminApplication` |
| `POST /api/v1/admin/applications/:id/reject` | `RejectApplicationBody` | 200 `AdminApplication` |
| `POST /api/v1/admin/applications/:id/request-info` | `RequestInfoBody` | 200 `AdminApplication` |
| `PUT /api/v1/admin/applications/:id/notes` | `ReviewNotesBody` | 200 `AdminApplication` |

Client (client token):

| Route | Input | Success |
|---|---|---|
| `POST /api/v1/client/applications/:id/response` | `multipart/form-data` `RespondFields` + files | 200 `LicenceApplication` (status `PENDING`) |

- Response files: one per code in `infoRequests[0].documents`, field name = the code. JPG, PNG or PDF (`PET_PHOTO`:
  JPG or PNG), each up to `UPLOAD_MAX_BYTES`. All requested documents and all questions are required.
- "Action needed": `status === 'INFO_REQUIRED'`; show `infoRequests[0]`. Pet detail uses the existing
  `GET /client/applications?petId=`.
- Text limits: `REVIEW_LIMITS`. Deadlines: `RESPONSE_DEADLINE_DAYS`.
- Approve sets the pet's `licenceNumber` (`PL-LIC-YYYY-00012`), type, issue date (today) and expiry (+1 or +3 years),
  so `GET /client/pets/:id` shows `ACTIVE`.
- Errors: 400 invalid input or missing/extra/wrong files; 404 unknown (or, for clients, not own); 409 the application
  is no longer in a state that allows the action (reload it); 413 file too large; 429 too many responses.

## BE
Built:
- Migration `20261229300000_application_review`: `CLOSED`, four requested-document kinds, `InfoRequest` table,
  decision columns on `Application`, `infoRequestId` on documents (the old `(applicationId, kind)` unique index is
  replaced by `(applicationId, kind, infoRequestId)`; no data changed).
- `modules/admin/applications` (controller, DTOs); `modules/applications` review, response and admin services.
- Decisions are a conditional update on the current status inside a transaction, so the second of two actions gets 409.
- Overdue requests close lazily: one `updateMany` before applications are read, decided or answered. No scheduler.

Verified: backend typecheck, lint, build, 216 unit tests (new specs failed first). Live on the rebuilt backend
container (volumes kept): approve/reject race and double approve give one 200 and one 409; licence set and pet
ACTIVE; request, double response (one 200, one 409), other client 404, client token on admin 403; overdue shows
CLOSED; admin download is an attachment with nosniff. `test:e2e` not run.

FE notes:
- Root `typecheck` fails until the client's `ApplyPage.spec.tsx` fixture has `decidedAt`, `rejectionReason`,
  `infoRequests` (and `infoRequestId` on documents).
- Add a `CLOSED` label (en/si/ta) to the status badge.
- Admin tab counts come from `counts`; `total` follows the chosen `status`.
- Made-up live records left in the dev database: PL-APP-2026-00351 to 00354 (pets "F4 ...", amali.test).

Open questions:
- Design shows "NIC copy" among supporting documents; the f3 form does not collect one.
- Design's list has a Type column (New/Renewal/Transfer); only new licences exist.
- Approve is allowed only from `PENDING`; reject also while waiting for the applicant. Confirm.
- Requestable documents are the four in the design; no free-text document request.

## BE: applying again (resolves the microchip question)
- `POST /client/applications` reuses the pet when the microchip is the same client's, the pet has no licence and
  all its applications are `REJECTED` or `CLOSED`. The pet's details are overwritten with the new ones, so the old
  application shows the new pet name. Any other match stays 409. Request and response are unchanged: FE needs
  nothing new to call it.
- The pet row is updated (locked) before the applications are checked, so of two concurrent resubmits one gets 409
  (same `submissionId`: both get the same application). Logic in `applications/reclaim-pet.ts`.
- Verified: typecheck, lint, 223 unit tests (new spec failed first). Live: reapply after reject, open and
  other-client 409, five concurrent rounds (one new application each), licensed 409. More made-up "F4 ..." records
  were left in the dev database. The CLOSED case is covered by unit test only.

## FE
Screens (all new or rebuilt; en/si/ta):
- Admin `/applications` (status tabs with `counts`, district filter, search, pagination), `/applications/:id` (applicant,
  pet, document downloads, request history with answers, licence and fee, notes, approve, reject with reason),
  `/applications/:id/request-info` (new route).
- Client `/applications/:id` (detail), `/applications/:id/respond` (new route, "Action needed", mobile and web),
  `/pets/:id` ("Action needed" card; history rows link to the detail). `CLOSED` label added; `INFO_REQUIRED` badge is
  purple as designed. `ApplyPage.spec.tsx` fixture fixed.

Still mock (Integrator):
- Admin: all of `services/api/applications.ts` (data in `mockApplications.ts`). Each function names its route. `getDocument`
  must use `responseType: 'blob'`; keep `services/downloadFile.ts` (forces octet-stream, download only).
- Client: `getApplication` and `respondToRequest` in `services/api/applications.ts` (data in `mockApplication.ts`).
  `getPetApplications` stays real. Respond: override the JSON `Content-Type`, longer timeout, as in submit.
- Errors are already mapped by status (`actionErrorKey`, `respondErrorKey`).
- Delete both mock files; both `ApplicationPages.spec.tsx` rely on their data.

Differences from the design, to confirm:
- No "NIC copy" (not collected); no council name on the officer message (not in the contract); the per-document
  explanations on RequestInfo are left out (no field).
- Type column and subtitle always say "New". `CLOSED` applications appear only under "All".
- Added, not in the design: reject-reason dialog, "Save notes" button, request history on review, client detail page,
  test-payment wording. Submitted shows the date without the time. Approve has no confirmation step (as designed).

Open questions:
- The admin sidebar badges and the top-bar search are still the old static mocks.

Verified: root typecheck, lint, test:unit. Chromium with long unbroken text at 320, 390, 768, 1024, 1440 in en/si/ta: no
horizontal overflow on the five application screens (pet detail card not checked in a browser). `build` and `test:e2e`
not run. si/ta wording needs a native speaker.

## Integration
Wired: all admin application calls (`apps/admin/src/services/api/applications.ts`, documents as authenticated
blobs saved via `downloadFile`), client `getApplication` and `respondToRequest` (multipart). Mock files deleted;
specs use `src/test/applicationFixtures.ts` and stub the API functions.

Changed:
- Approve now asks for confirmation (it issues a licence and cannot be undone).
- Errors: admin actions 409 (with Reload, also on request-info), 404, 400/413; download 404; client respond adds 404.

Resolved open questions (kept as built, for the user to confirm): no NIC copy and no free-text document request;
Type is always "New"; approve only from `PENDING`, reject also while `INFO_REQUIRED`; `CLOSED` only under "All";
tab counts only on Pending and Info requested.
Still static (not in this feature): admin sidebar badges and top-bar search.

Verified in Chromium against the running stack: list and search, download bytes and file name, approve (cancel,
confirm, licence on the client), reject then reapply with the same microchip, request info then respond, two admins
deciding at once, client responding after a decision, unknown ids. Console errors: only the expected 409 and 404.
Root lint, typecheck, test:unit (backend 223, admin 13, client 33) and build pass. `test:e2e` not run.
Not checked live: overdue closing (BE covered it), 413 (the client blocks large files first).

QA should try: the flow in si and ta (wording needs a native speaker), the Approve dialog on a narrow screen,
downloads of a requested photo, an overdue request.
Made-up "F4 ..." clients, pets and applications were left in the dev database.

## BE: QA fixes (defects 2, 3)
- 2: the shared `trim`/`trimEach` (`modules/address/dto/field.transforms.ts`) turn CRLF into LF before the length
  rules, so answers, message, reason and notes count a line break as one character and are stored with LF.
- 3: `request-info` keeps one of each question (compared after trimming, case-sensitive). The reply's
  `questions` can be shorter than what was sent. Requests stored before this fix may still hold duplicates.
- Verified: 226 backend tests (3 new, failed first), typecheck, lint; live on the stack for both.

## FE (after QA)
- 1: the "Action needed" card and the mobile header name wrap (header text column can now shrink). Checked in Chromium
  with stubbed APIs, 50-character pet and 80-character profile name, 320 to 1440 in en/si/ta: no overflow.
- 3: stored requests may still repeat a question, so question lists are keyed by position (respond form, answers on
  client detail, admin history). Tests failed first.
- 4: "Tick a document or add a question" clears as soon as one is ticked or added. Test failed first.
- 5: cause: turbo ran jest and both vitest suites at once, each sizing its workers to all 10 cores (load 22 from the
  run alone; tests 5-8 times slower than in isolation, 4.7s at worst under extra load). The root `test:unit` script
  now passes `--concurrency=1`; no timeout changed. Slowest test: about 600ms (was 1-2.8s), same total time when idle.
  10 root `pnpm test:unit --force` runs and 3 more with 48 busy processes all passed (slowest 2.9s under that load;
  the whole run then takes about 45s instead of 27s). The 5000ms failures themselves did not reproduce here.
- Not touched: defect 2.

## FE (Back keeps drafts)
Leaving the client respond screen or the admin request-info screen (browser Back, in-page back, Cancel) and returning,
or Forward, restores text, answers, ticks, added or removed questions, deadline and attached files.
- `services/drafts.ts` in each app: memory only, keyed by application id; a reload loses it.
- Cleared on successful send, login, logout, session expiry, sign-out in another tab, and when the request changed
  (client: a new request id; admin: another request made on the application since).
- Tests (`RespondDraft.spec.tsx`, `RequestDraft.spec.tsx`): restore cases failed first. Chromium with stubbed APIs at
  390 and 1440: real Back, Forward, in-page back and a real file pick. Root lint, typecheck, test:unit, build pass.
  `test:e2e` not run.
- To confirm: admin "Cancel" keeps the draft, the same as Back.

## FE (lead): Cancel discards
Admin request-info "Cancel" now drops the draft; Back and the in-page back link still keep it.

## QA
**PASS** (round 3, 2026-12-29, after "Back keeps drafts" and "Cancel discards"; Chromium against the rebuilt
`petlanka-local` stack, volumes kept). No defects found. No feature code changed, nothing committed.

### Drafts, verified in the running apps (in-app navigation, checked that no reload happened)
- Client respond: answers (with a line break) and the attached file survive Back, Forward and the in-page back link;
  the restored file and answers are what gets sent. A refused send keeps them. Each application has its own draft.
- Admin request-info: ticks, added and removed questions, message and deadline survive Back, Forward and in-page
  back, and are what gets sent. Cancel discards.
- Kept when the access token expires and is renewed.
- Gone after logout, session expiry (both tokens dead), and sign-out in another tab (form closed, and for the client
  also with the form still open); after successful send; after a newer information request. A second client on the
  same browser sees nothing of the first one's draft. A reload forgets, as documented.

### Also run
- `pnpm lint`, `typecheck`, `build`: pass.
- `pnpm test:unit --force`: 4 of 4 passed (backend 226, admin 22, client 39).
- Full e2e, QA_F1-F4, `--workers=1`: 79 passed, 0 failed, 2 skipped (f0, needs its own flag). This repeats the round 2
  checks (five fixed defects, acceptance, rules, authorization, long text at 320-1440 in en/si/ta).

### Observations (not counted)
- Pressing Back while a response is still uploading: it is sent, then the app moves to the application detail page
  although the user had gone back.
- From code, not tried: the admin list returns to Pending, page 1 after Back from a review.
- Design differences beyond those listed above: admin detail values left-aligned; no icons on decision buttons or
  document tiles; client respond cards solid, not dashed; reference and deadline in their own card on mobile; web
  respond has no white section cards and says "Back", not "Back to My Pets".

### Not verified
si/ta wording (needs a native speaker); 429 on the response route; admin roles other than the seeded Super Admin, or
a second admin account on the same browser; browsers other than Chromium; real phones.

### Artifacts
- `qa-artifacts/f4-review/`: screenshots, `long/`, `design/`, `draft-client-restored-390.png`,
  `draft-admin-restored-1440.png`, `video.mp4` (25s).
- Earlier rounds: `qa-artifacts/f4-review-round1/`, `f4-review-round2/`.
- Specs: `tests/e2e/tests/client/f4-review-*` (drafts: `f4-review-drafts*`). Also edited: `global-setup.ts`,
  `f2-pets-video.spec.ts`.
- f0-f3 evidence folders were backed up and restored after the full run. Made-up records remain in the dev database.
