# f1-profile

Design screens (ref-doc/Design.html): Profile, WebProfile, Register, WebRegister, Welcome, OTPVerify.

## Scope
- `GET` and `PATCH` `/api/v1/client/me` (authenticated client only, own record).
- Client Profile page uses the API instead of `data/profile.json`; logout works from the app (mobile and web).
- Bugs from f0 QA: register requires a phone it never sends and does not prefill the verified identifier; "Sign Up" for a guest lands on `/login`; the OTP error stays while a new code is typed.

## Rule: login identifiers
`phone` and `email` are what OTP login matches on. Neither register nor `PATCH /me` may set or change them without OTP verification, or one person could attach another's number to their own account. In this feature the verified identifier is shown read-only, the other one is not collected or required. Verified contact changes are out of scope.

## Acceptance
1. A new client logs in by OTP, registers, and sees their own data on Profile.
2. Editing profile fields persists after reload; invalid NIC or a NIC already in use gives a clear error.
3. A client cannot read or change another client's record; admin tokens and no token are rejected.
4. `PATCH /me` with `phone` or `email` is rejected.
5. Logout revokes the refresh token and protected pages redirect.
6. New text exists in en, si and ta. `pnpm lint`, `typecheck`, `test:unit`, `build` pass.

## API contract
Types: `packages/types/src/client.ts`. All need a client access token (`Authorization: Bearer`).

| Route | Body | Success |
|---|---|---|
| `GET /api/v1/client/me` | - | 200 `ClientProfile` |
| `PATCH /api/v1/client/me` | `UpdateClientProfileRequest` | 200 `ClientProfile` |
| `POST /api/v1/client/auth/register` | `RegisterClientRequest` | 201 `{ id, fullName }` |

- 400: validation failure (`message` is a string array). Any unknown field is rejected, including `phone`, `email`, `id`.
- 401: missing or invalid token. 403: admin token. 404: user no longer exists. 409: `NIC is already in use`.
- `province`, `district`, `city` must be sent together and be a valid combination (English names). `null` is rejected.
- NIC is stored with an upper-case `V`/`X`.
- `POST /client/auth/refresh` rejects admin refresh tokens with 401.

## BE
Built:
- `GET`/`PATCH client/me` (`modules/client/me`, logic in `modules/users`); register now goes through the same service (409 on duplicate NIC). No migration.
- `JwtGuard` checks token type against the controller path: `admin/...` needs an admin token, everything else a client token.
- Global `ValidationPipe` now has `forbidNonWhitelisted` and `transform` (`src/validation-pipe.ts`).
- Refresh rotation is atomic: the old token is revoked conditionally, so parallel calls with one token give one 201 and the rest 401. FE must share a single in-flight refresh.
- Fixed refresh and logout: only the oldest active token was ever matched, and bcrypt ignores bytes past 72 so one user's JWTs all matched each other. Now SHA-256 lookup by unique token. Existing refresh tokens are invalid: log in again.

QA fixes (backend tests 107; `typecheck`, `lint` pass; backend image rebuilt, volumes kept; checked live):
- D1: `otp/request` and `otp/verify` need exactly one non-empty `phone` or `email` (else 400). Every login-identifier
  filter is built by `identifierWhere` (`modules/auth/identifier.ts`), which throws rather than query unfiltered. Other
  lookups use `findUnique` or ids from a verified token.
- D2: tokens carry `use: access|refresh`. `JwtStrategy` accepts only `access`; both refresh routes verify signature,
  expiry and `use: refresh`. Tokens issued earlier are rejected: log in again.
- D3: `fullName` (2-100) and `streetAddress` (1-200) are trimmed and length-limited on register and `PATCH`.

Open questions:
- Integrator: the backend image bakes in `packages/types`, so type changes need `docker compose up -d --build backend`.
- FE: `ClientProfile` is flat (no `address` object) and most fields can be `null`. Send the three location fields together.
- Not fixed (out of scope): admin refresh issues tokens without `role`; OTP has no rate or attempt limit.

## FE
Screens: Profile (390 and 1440) rebuilt to the design, flat nullable `ClientProfile`, edit form, language, logout
(also shown while the profile is loading or failed). The mobile green header is hidden on `/profile`.
Routes unchanged. Register shows the verified phone/email read-only and sends neither; 409 shows "NIC already in use";
guest "Sign Up" opens `/login` as "Create your account" and continues to `/register`; typing clears the OTP error.

For the Integrator (still mock or local):
- `hooks/useClientProfile.ts` returns `data/profile.json`; save only changes local state. Replace with `GET`/`PATCH /v1/client/me`
  (axios in `services/api/`). `save` must reject with the axios error (the form maps 409), and update `profile` on success.
- Logout only clears local storage: call `logout(refreshToken)` from `services/api/auth.ts` (acceptance 5).
- Web header avatar "KP" (also in the design) and mobile greeting name "there" in `AppShell` are hardcoded.
- Register prefill comes from router state after OTP (survives reload); it is hidden if `/register` is opened without it.
- Notifications, pets, applications and home stay mock (out of scope).

Open questions:
- Design items left out, no API behind them: SMS/email notification toggles, "Change mobile number" (out of scope),
  "Help & support".
- The design has no profile edit screen and no address on the profile view; address is visible in the edit form only.
- Design Welcome/Register screens differ from the built ones (labels, "Already registered?", back button); not restyled.

QA fixes (client only):
- D4: invalid phone message is translated (`auth.login.phoneInvalid`, en/si/ta).
- D5: OTP boxes shrink to fit; at 320px all six are on screen, no horizontal scroll.
- D6: logout lands on Welcome (`/`). Session expiry still goes to `/login`.
- Client `typecheck`, `lint`, `test:unit` (12/12) pass. Checked in the browser against the local stack.
- QA: `f1-profile.spec.ts` and `f1-session.spec.ts` assert `/login` after logout; those assertions need updating
  (not rerun here).

## Integration
Wired:
- Profile uses `GET`/`PATCH client/me` (`services/api/profile.ts`). `AppShell` owns the profile and passes it through the
  Outlet context, so the header name/initials update on save. `data/profile.json` deleted.
- Logout revokes the refresh token, and clears local state even if the call fails.

Fixed in `interceptors/auth.interceptor.ts`:
- A rejected refresh deadlocked (the refresh request waited on itself) and the promise was never reset.
- A rejected refresh now ends the session and redirects to `/login`; network errors and 5xx keep it.
- A late 401 reuses the already-renewed token; a Web Lock stops two tabs spending the same refresh token.
- Logout reads the refresh token at send time, so a refresh before the retry revokes the new one.

QA should try: the flows above in two tabs, offline logout, si/ta header and Profile, edit then reload.

Open:
- Backend rotation is not atomic (`auth.service.ts` `refreshTokens`: find, then update), so parallel calls with one token
  can both succeed. Fix: `updateMany` where `revokedAt: null` and require count 1.
- `apps/admin/src/interceptors` still has the old deadlock.
- Pets, notifications and home are still mock; the greeting is always "Good morning".

## QA
**PASS** (round 2, 2026-12-29; `docker compose up -d --build --wait`, volumes kept; made-up data only).

Gates (`--force`): `lint`, `typecheck`, `build` pass; `test:unit` backend 107, client 12, admin 1.
`QA_F1=1 pnpm test:e2e`: 8 passed, 2 skipped (f0 evidence specs, need `QA_F0=1`). Acceptance 1-6 pass.

### Round 1 defects, retested
- D1 takeover, fixed. 400 for code only, null/empty/both identifiers, objects, arrays, non-strings, urlencoded,
  top-level array, `text/plain`, `__proto__`, on verify and request. Victim phone with own code: 401. Replay: 401.
- D2 refresh as access, fixed. Live, rotated, revoked and admin refresh tokens get 401 on `me`, register and both
  logouts; access token on either refresh route, cross-side refresh, tampered and `alg:none`: 401.
- D3 fixed: blank, 1-char-after-trim, 101-char name, 201-char street: 400 on register and `PATCH`; 100/200 accepted,
  values trimmed.
- D4 fixed (si/ta at 390 and 320). D5 fixed (all six OTP boxes on screen at 320).
- D6 fixed: Welcome after normal, expired-access, both-tokens-dead and offline logout; expiry still goes to `/login`.

### Open
- D7 Low: a blank or over-long name/street passes client validation and shows only "Could not save your changes" /
  "Registration failed". Steps: Edit Profile, Full Name = 4 spaces, Save. Expected a field message.
- Security, pre-existing and out of scope, fix before real users: OTP verify has no attempt limit
  (30 wrong guesses, then the right code still returned 201).
- By design: an access token stays valid until expiry (15 min) after logout; after an offline logout the refresh
  token stays valid server-side.

Also verified: no/bad token 401, admin token 403; `phone`/`email`/`id` rejected; duplicate NIC 409; two tabs make one
refresh call; 500 on `me` keeps the session and Log Out; Profile at 390 and 1440 matches the design apart from the
omissions under FE.
Not covered: real devices, browsers other than Chromium, admin UI beyond the e2e smoke test.

Artifacts: `qa-artifacts/f1-profile/` (`video.mp4`, 14s; `m*` mobile, `w*` web, `l-*` si/ta screenshots).
Specs: `tests/e2e/tests/client/f1-profile.spec.ts`, `f1-session.spec.ts`, `f1-profile.helpers.ts`.
