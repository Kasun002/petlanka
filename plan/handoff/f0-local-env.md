# f0-local-env

Screens: none new. Verify the existing login screens (design: Welcome, Login, OTPVerify, AdminLogin) against the running stack.

## Scope
- `docker compose up -d --wait` starts Postgres, backend (3000), client (5173) and admin (5174) with hot reload.
- Migrations and seed run without manual steps; env values come from .env.example files.
- CI triggers on `master` and its steps work (check for missing Prisma generate, database for E2E).
- README setup section matches.

## Acceptance
1. From no containers, one command gives a healthy stack.
2. `/api/v1/client/health` and `/api/v1/admin/health` report the database up.
3. Admin can log in with the seeded account; a client can log in with an OTP read from the backend log.
4. `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` and `pnpm build` pass.

## DevOps

### Run
`docker compose up -d --wait` (compose project `petlanka-local`, own volume `petlanka-local_postgres_data`).
After dependency or config changes: add `--build`. Stop: `docker compose down`.

| Service | URL |
|---------|-----|
| Backend | http://localhost:3000/api/v1/client/health, /api/v1/admin/health |
| Client  | http://localhost:5173 |
| Admin   | http://localhost:5174 |
| Postgres | localhost:5432 (dev), localhost:5433 (test) |
| pgAdmin | http://localhost:5050 |

Admin login: seeded account, see `apps/backend/.env.example`.
Client OTP: `docker compose logs backend | grep OTP`.
Hot reload covers `src/` of each app, `packages/{types,i18n}/src` (frontends) and `apps/backend/prisma`.
Backend reads `@petlanka/types` from the built image: rebuild after changing it.

### Verified
- Acceptance 1: image removed, fresh project and volume, one command: all healthy, both migrations and seed applied.
- Acceptance 2: both health routes 200, `database: up`.
- Acceptance 3 (API): admin login 201; OTP request 201, code from backend log, verify 201. CORS preflight allows :5174.
- Acceptance 4: `pnpm lint|typecheck|test:unit|build` exit 0 on host (`--force`) and in a clean container.
- CI commands in a clean container against `postgres_test`: all exit 0, integration 2/2.
- E2E 4/4, both with Playwright starting the apps (`CI=true`) and against the docker stack.
- Hot reload: backend recompile, client and admin serve edited modules.

Not verified: the GitHub Actions run itself (nothing pushed); login screens by clicking in a browser.

### Fixes needed to get there (please review)
- `apps/backend/prisma.config.ts` was missing: Prisma 7 had no database URL.
- `seed.ts` imported `dotenv`, not installed; also exits non-zero on failure now.
- `CORS_ORIGINS` added to backend `.env.example`: frontends were blocked without it.
- New migration `20261228000000_user_profile_fields`: schema had drifted, client OTP returned 500.
  **It drops `User.firstName` / `User.lastName`** (not in the schema any more).
- Test-only: `supertest` default import; Jest integration config compiles ESM `@nestjs/jwt|passport`;
  stale E2E specs updated to the real screens; Playwright now starts the backend too.
- CI: `master`, pnpm version conflict removed, Prisma generate and package builds before lint, job env.

### For others
- `.env` files created from the old examples need `CORS_ORIGINS` added.
- The stopped `petlanka` containers and `petlanka_postgres_data` (main checkout) were not touched.
  They use the same ports, so run one stack at a time.
- `apps/client/vite.config.js` (and `.d.ts`, vitest twins) are committed build output that Vite
  loads instead of `vite.config.ts` (FE to remove).
- README is still over 200 lines (was 357 before).

## QA

**PASS** (local). All four acceptance items verified independently.

1. `docker compose down` (volumes kept), 0 containers, `up -d --wait`: exit 0 in 62s, all healthy.
   Empty database (throwaway, tmpfs): both migrations and seed applied, no schema drift.
   Not repeated: image build from scratch, fresh named volume.
2. Both health routes 200, `database: up`.
3. Clicked through in the built-in browser and by Playwright: admin validation, wrong password, login;
   client (375px) validation, wrong OTP, OTP from backend log, lands on `/register` (new user).
   Only console errors are the expected 401s.
4. `lint`, `typecheck`, `test:unit` (53/53), `build` with `--force`: exit 0.

E2E: 4 passed, 2 skipped (the new QA spec). QA spec with `QA_F0=1`: 2/2.
Not verified: GitHub Actions run; registration submit; returning-user OTP login to `/home`;
email OTP; hot reload (DevOps only).

### Defects
None blocking. Minor, not from this feature:
- Register form requires a phone, is not prefilled with the verified number, and `RegisterPage`
  `onSubmit` never sends phone or email (seen in code).
- Guest "Sign Up" on Welcome ends on `/login` because `/register` needs auth.
- The "Invalid or expired code" message stays while a new code is typed.

### Artifacts
`qa-artifacts/f0-local-env/`: `video.mp4` (16s), `admin.webm`, `client.webm`, `01`-`08` PNGs.
Spec: `tests/e2e/tests/client/f0-login.spec.ts` (new, uncommitted):
`QA_F0=1 pnpm --filter @petlanka/e2e test f0-login --project=client --workers=1`
