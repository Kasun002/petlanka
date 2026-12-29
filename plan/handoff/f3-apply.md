# f3-apply

Design screens (ref-doc/Design.html): RegisterPet, Payment, Success, WebRegisterPet, WebPayment, WebSuccess, PetDetail (application history).

## Scope
- Application model (additive migration). Submitting a new-licence application creates the pet as PENDING (no licence until f4 approves it).
- Three steps: pet details, documents and fee, then submit and success. Client reads own applications (list, detail, pet history).
- Documents: vaccination record and pet photo as the design shows. JPG, PNG or PDF (photo: JPG or PNG), up to 4MB.
- Payment is MOCKED (user decision): record the chosen method, mark paid in dev. No card, account or wallet fields anywhere.
- Fees come from the design and are computed by the server, never taken from the client.
- Admin review screens, RequestInfo and RespondRequest are `f4-review`. Notifications stay mock.

## Security rules
- Uploads: validate size and real file content (not just extension or declared type), generate stored names, store outside the web root, serve only to the owner (and admins in f4). Keep files out of git; persist them across container rebuilds.
- A client can only read or attach to their own applications and pets.
- Mock payment must not be usable as real payment in production: refuse or mark it clearly when NODE_ENV is production.

## Acceptance
1. A client completes an application with documents and a payment method, sees Success, and the pet appears as PENDING with its application history.
2. Invalid, oversized or disguised files are rejected with a clear message.
3. Microchip number already registered gives a clear error; double submit creates one application.
4. Another client's application or document returns 404; admin and missing tokens are rejected on client routes.
5. Mobile and web layouts, en/si/ta. `pnpm lint`, `typecheck`, `test:unit`, `build`, `test:e2e` pass.

## API contract
Types and constants: `packages/types/src/application.ts` (`LicenceApplication`, `SubmitApplicationFields`,
`LICENCE_FEES`, `licenceFee`, `UPLOAD_MAX_BYTES`, `MICROCHIP_REGEX`, `PAYMENT_METHODS`). All need a client `Authorization: Bearer`.

| Route | Input | Success |
|---|---|---|
| `POST /api/v1/client/applications` | `multipart/form-data` | 201 `LicenceApplication` |
| `GET /api/v1/client/applications` | `page`, `limit`, `petId` | 200 `PaginatedResponse<LicenceApplication>`, newest first |
| `GET /api/v1/client/applications/:id` | - | 200 `LicenceApplication` |
| `GET /api/v1/client/applications/:id/documents/:documentId` | - | 200 file bytes (attachment) |

Fees (rupees), computed by the server from `licenceType` and `sterilised`:

```ts
LICENCE_FEES: Readonly<Record<LicenceType, Readonly<{ sterilised: number; unsterilised: number }>>>
// ONE_YEAR:   { sterilised: 1500, unsterilised: 2500 }
// THREE_YEAR: { sterilised: 4050, unsterilised: 6750 }
licenceFee(licenceType: LicenceType, sterilised: boolean): number
```

Show `licenceFee(type, sterilised)` in step 2 and the order summary; after submit show `fee` from the response.
The unsterilised 1-year fee is from ApplicationReview; the 3-year one (6750) assumes the same 10% saving.

Submit is one request at the end of step 2. Steps 1 and 2 stay in FE state; there is no draft or upload route.
- Text parts: every field of `SubmitApplicationFields`. File parts: `vaccination` (JPG, PNG or PDF, required),
  `photo` (JPG or PNG, optional). Each at most `UPLOAD_MAX_BYTES`. Do not send a fee.
- Generate `submissionId` once per form and reuse it on retry: the same id returns the first application.
- Errors (`{ statusCode, message }`; `message` is a string, or a string array for field validation):
  - 400 invalid or unknown field, missing vaccination record, wrong file content, future `dob`,
    incomplete profile (`Complete your profile before applying`)
  - 409 `This microchip number is already registered`
  - 413 file over the size limit
  - 429 too many submissions from one IP
  - 503 production: online payment is not available (payment is mocked)
  - 401 missing or invalid token, 403 admin token, 404 not found or not yours
- Documents need the bearer token: fetch as a blob and use an object URL, not a plain `<img src>`.
- Pet history: `GET /client/applications?petId=<id>` (empty list for a pet that is not yours).
- A submitted pet appears in `GET /client/pets` with status `PENDING`.

## BE
Built:
- `Application` and `ApplicationDocument` models, migration `20261229200000_applications` (additive only).
- `modules/applications` (service, storage and content check, mapper, DTOs), `modules/client/applications`.
- Submit creates the pet (no licence, so `PENDING`), application and document rows in one nested write; files are
  removed if it fails. `(ownerId, submissionId)` and microchip are unique, so a double submit gives one application.
- Content is judged by the first bytes; names are UUIDs; files are served only to the owner, as attachments.
- Payment is mocked (`mockPayment: true`); submit returns 503 when `NODE_ENV=production`.
- POST is rate limited per IP with the existing throttler (`OTP_IP_LIMIT`, default 20 per 15 minutes).
- `docker-compose.yml`: volume `upload_data` at `/data/uploads` (`UPLOAD_DIR`). Uploads are git/docker ignored.

Fees depend on sterilisation (added after the first round).
Verified: backend 179 unit tests, typecheck, lint, build; root lint, typecheck, test:unit, build. Live on the
stack: concurrent double submit (one application), 409, 400 disguised, 413, pet `PENDING`, owner download, 404
for another client, 401, files kept after a backend recreate. The test records were removed. `test:e2e` not run.

FE notes:
- Stack: `docker compose up -d --build backend` after changing `packages/types` (the backend uses its built copy).
- Design fields: Colour, Sex, Sterilisation and Microchip are new and required; Date of birth is required by the
  API, so the web form needs it too. Species: the design shows Dog and Cat; the API also takes Bird, Rabbit, Other.
- Kept-at has no inputs in the design's step 2: omit `city`/`district` to use the profile address.
- "Uploaded" in step 2 means the file is chosen; nothing is sent before submit.
- Card, wallet and bank are a choice only. No payment detail inputs.
- `ApplicationStatus` matches the FE `AppStatus`. No officer notes or reply route until f4.
- `crypto.randomUUID()` needs HTTPS or localhost.

Open questions:
- Date of birth: the mobile design has no asterisk and the web design has no field. Required for now (as the
  current FE and `Pet.dob` have it). Confirm, or make it optional (nullable column and type).
- Unsterilised 3-year fee Rs. 6,750 is an assumption (10% off 3 x 2,500, as for sterilised). Confirm.
- Vaccination record is treated as required.
- "Download receipt" and the SMS/email confirmation on Success have no API (notifications stay mock).
- Production has no payment provider, so applications cannot be submitted there yet.

QA defect 2 fixed (NUL byte gave 500): the shared `validationPipe` (`apps/backend/src/validation-pipe.ts`) now
returns 400 `Input must not contain NUL characters` for any body, query or path value, on all routes (spec
`validation-pipe.spec.ts`, failed first). Backend 190 unit tests, typecheck, lint pass; checked live on the ids,
`petId`, pet id, `name`, `breed`, `colour` and admin login.

## FE
Screens changed (apps/client):
- `/apply`: rebuilt to the design (mobile and web): pet details (Dog/Cat, optional photo, all fields
  required including date of birth), documents and fee with payment method, success. No card or account fields.
  Mobile `/apply` has no app header or tab bar (as designed). The old review step is gone.
- `/pets/:id`: application history with loading, error and empty states. Rows are not links, because
  `/applications/:id` still reads mock JSON (f4).
- Shared: `ApplicationStatusBadge`, new `status.INFO_REQUIRED` in `@petlanka/i18n` common (en/si/ta).

Still mock (Integrator): `services/api/applications.ts` (`submitApplication`, `getPetApplications`) keeps
submissions in memory and sends nothing. To wire it:
- submit: `FormData` with every `SubmitApplicationFields` entry as a string (omit `city`/`district`),
  files `vaccination` and `photo` (only when not null). Override the client's JSON `Content-Type`
  and use a longer timeout than the 10s default.
- history: `GET /v1/client/applications?petId=` and return `data`.
- Error texts are already mapped by status in `services/api/errors.ts` (`submitErrorKey`).
- After submit, My Pets and Home reload on navigation, so the PENDING pet needs no extra work.

Design differences, to confirm:
- The design has no control to choose the vaccination record: it is picked in the "Documents uploaded" card.
- Left out: "Download receipt", the SMS/email confirmation line, "change the address on the next step" (there
  are no inputs for it) and "update this later with a vet certificate" (no such feature).
- "We've received your payment" shows only when `mockPayment` is false; mocked submissions say no money was taken.
- 3 years is preselected, as highlighted in the design (its mobile total still shows the 1-year figure).
- Date of birth has an asterisk on mobile and is added on web (API requires it).
- Back button kept on web step 1 and 2 (the web design has none).

Open questions:
- "Renew licence" on pet detail (f2) opens this new-pet form; an existing microchip would get a 409.
  Hide it until a renewal feature exists?
- "Online discount -10%" in the design's summary applies only to the 3-year licence; wording kept.

Verified: client typecheck, lint, test:unit (24). Checked in Chromium at 390, 800 and 1440 with stubbed APIs.
`test:e2e` not run; si/ta texts need a native-speaker review.

## Integration
Wired:
- `services/api/applications.ts`: real `POST /client/applications` (multipart, 120s timeout, upload percent on the
  button) and `GET ?petId=&limit=50` for pet history. The in-memory mock is gone.
- One `submissionId` per form; the token-refresh retry resends the same FormData (`applications.spec.ts`).

Fixed or changed:
- Disguised files now name the file problem; no response from the server has its own message (en/si/ta).
- "Renew Licence" removed from pet detail, with its `pets.renew` key, until renewal exists.
- No mock JSON deleted: `applications.json`, `home.json` and `notifications.json` are still imported.

Verified in a browser on the running stack:
- Disguised file 400, incomplete profile 400, duplicate microchip 409 (desktop and 375px).
- Expired access token: 401, refresh, 201. A double click made one application. 3.5MB photo uploaded.
- Success, PENDING pet on Home and My Pets, application history on pet detail.
- Root lint, typecheck, test:unit, build pass. `test:e2e` not run.
- Not exercised live: 413, 429, 503, network failure, the upload percent (too fast on localhost).

QA should try: slow-network upload, files over 4MB, si/ta layouts (texts need a native-speaker review).
Test data left in the dev DB: pet "Bruno" (PL-APP-2026-00002) on `nimal.test@example.com`, which was the
no-pets empty-state account, and a new client without a profile (phone +94770001903).

Still open for the user: the BE and FE open questions above (date of birth required, 3-year unsterilised fee,
design differences). The Renew Licence question is resolved by hiding it.

## QA

**FAIL** (round 3, 2026-12-29). Defects 5 and 7 are fixed. Defect 6 is fixed where it was reported but not on the
apply form at 1024px. Nothing else failed; the remaining defect is Low.

### Round 2 defects, retested

5. **Fixed.** `pnpm test:unit --force` at the root: 8 of 8 runs pass (client 30, admin 7, backend 190).
6. **Partly fixed, still open (Low).** Home, My Pets, pet detail and success now wrap a 50-character name and
   60-character breed at 320 to 1440 in en/si/ta. Apply steps 1 and 2 do not at 1024px (en, si, ta): steps: at
   1024px wide, type a 50-character name without spaces. Expected: it wraps. Actual: the page scrolls sideways by
   150 to 240px, pushing Continue (step 1) or the heading and licence cards (step 2) off screen
   (`17-long-name-step1-1024.png`, `17-long-name-step2-1024.png`). A 25-character word does not do it. Likely
   fix: `minmax(0,1fr)` in the `lg:grid-cols` of `PetDetailsStep` and `PaymentStep`, as done on pet detail.
7. **Fixed** at 390 and 1440: a direct `?step=2` lands on step 1; Back, edit, Forward stays on step 1 with the
   edit; an emptied field cannot reach step 2; reload works; the submitted name is the edited one; padded values
   do not bounce (`fix7-*.png`).

Defects 1 to 4 pass again in the full suite.

### Checks on the rebuilt stack (volumes kept)

- `lint`, `typecheck`, `build` (all `--force`): pass.
- `QA_F1=1 QA_F2=1 QA_F3=1 pnpm test:e2e --workers=1`: 53 passed, 1 failed (defect 6, `f3-apply-fixes2.spec.ts`),
  2 skipped (f0, not requested). After that run only that spec's tolerance changed (ignore 1px); it was rerun
  alone and fails at 1024px only.

### Notes

- Only the first bytes of a file are checked; mock payment is refused only when `NODE_ENV` is exactly
  `production`; web success keeps the full navigation; si/ta wording needs a native speaker.
- QA data (made up) is left in the dev database and `upload_data` volume.

### Artifacts

- `qa-artifacts/f3-apply/` (screenshots re-recorded, `video.webm`, `video.mp4`, about 20s).
  f0, f1 and f2 evidence is unchanged.
- `tests/e2e/tests/client/f3-apply*.ts`, `f2-pets*.ts`, `tests/e2e/global-setup.ts`, `playwright.config.ts`.

## FE: QA fixes (defects 1, 3, 4)
- 1: `/pets/:id` uses its two columns from 1024px (`lg`), not 768px; long values wrap inside their column.
- 3: application history has its own load error (`pets.historyError`, en/si/ta).
- 4: apply step 2 is the history entry `/apply?step=2`. Browser Back and the in-page back button return to
  step 1 with values and files kept; a reload starts again at step 1.

Verified: client lint, typecheck, test:unit (27; new tests for 3 and 4 failed before the fix). In Chromium on the
running client with stubbed APIs: no overlap at 375, 768, 1023, 1024, 1440 in en/si/ta; Back/Forward/reload on
step 2 at 375 and 1440. `test:e2e` not rerun. Defect 2 (NUL byte) is backend.

## FE: QA fixes (defects 5, 6, 7)
- 5: cause: react-router renders a navigation inside `React.startTransition`, so it lands after the click
  returns; the Back test read the next step with `getBy`, which lost under load. Tests now wait with `findBy`
  for something only the target step has (shared helpers in `pages/applyTestUtils.tsx`).
- 6: long unbroken names and breeds wrap on Home, My Pets, pet detail (also its `minmax(0,1fr)` column) and
  the documents card. Home cards are capped at 220px wide on mobile.
- 7: the apply form lives in `ApplyPage`; step 2 shows only while step 1 still holds exactly what Continue
  accepted. After an edit, Forward stays on step 1. Direct link or reload of `?step=2` lands on step 1.

Verified: 6 root `pnpm test:unit --force` runs, all green (client 30; defect reproduced 2 of 2 before). Root
lint and typecheck pass. Chromium, stubbed APIs: 50/60-character values at 320 to 1440 in en/ta (no overflow);
Back, Forward and reload on step 2 at 375 and 1440. `test:e2e` not rerun.

## Final fix (lead)
Defect 6 at 1024px: `minmax(0,1fr)` on the apply step grids. `f3-apply-fixes2.spec.ts` 3/3, lint, typecheck, unit tests and build pass. The full e2e suite was not rerun after this change.
