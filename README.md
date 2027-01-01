# Petlanka

Pet licensing for Sri Lanka: owners apply for a licence from the client app, council staff review it in the admin app. TypeScript monorepo with a NestJS API and two React apps, in English, Sinhala and Tamil.

## What it does

- **Client app:** sign in with a one-time code (phone or email), register, apply for a pet licence with documents and payment (mocked), answer requests for more information, view pets, applications and notifications, edit the profile.
- **Admin app:** review, approve or reject applications, request more information, assign them to reviewers, search, browse pets and owners, dashboard and reports, manage admin accounts, system settings.

## Screenshots

![Slideshow of the client and admin apps](docs/media/screenshots.gif)

**Demo video:** [all features in one recording](docs/media/demo.mp4) (3½ minutes, no sound). Both were made from QA runs with made-up data, so screens recorded earlier may differ slightly from the current app.

## Architecture

```
petlanka/
├── apps/
│   ├── backend/          NestJS API (port 3000)
│   ├── client/           React + Vite client app (port 5173)
│   └── admin/            React + Vite admin app (port 5174)
├── packages/
│   ├── types/            Shared API types, validation rules, Sri Lanka address data
│   ├── i18n/             en / si / ta translations
│   ├── tsconfig/         Shared TypeScript configs
│   └── eslint-config/    Shared ESLint flat configs
├── tests/e2e/            Playwright tests
├── docker-compose.yml    Local stack (project name petlanka-local)
└── .github/workflows/    CI
```

---

## Technology stack

| Layer | Technology |
|-------|-----------|
| Monorepo | Turborepo 2 + pnpm 10 workspaces |
| Backend | NestJS 11, TypeScript 5, Passport JWT |
| ORM | Prisma 7 (PostgreSQL, `@prisma/adapter-pg`) |
| Client and admin | React 19, Vite 8, Tailwind CSS 3, React Router 7, Axios, React Hook Form, react-i18next |
| Shared types | `@petlanka/types`, `@petlanka/i18n` |
| Backend tests | Jest 29 + Supertest |
| Frontend tests | Vitest 3 + Testing Library |
| E2E tests | Playwright 1.49 |
| Linting | ESLint 9 (flat config) |
| Formatting | Prettier 3 |
| CI | GitHub Actions |

---

## Development setup

Docker is the only requirement:

```bash
docker compose up -d --wait
```

| Service | URL |
|---------|-----|
| Client app | http://localhost:5173 |
| Admin app | http://localhost:5174 |
| API | http://localhost:3000/api/v1 |
| pgAdmin | http://localhost:5050 |
| PostgreSQL | `localhost:5432` (dev), `localhost:5433` (test) |

Migrations are applied and a super admin is seeded on start. Settings come from the `apps/*/.env.example` files.

**Signing in**

- Admin: `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` from `apps/backend/.env.example`.
- Client: enter any phone number (`+94XXXXXXXXX`) or email, then read the code from the log:

```bash
docker compose logs backend | grep "\[OTP\]" | tail -1
```

Changes under `src/` (and `apps/backend/prisma/`) reload automatically. After dependency or config changes run `docker compose up -d --build --wait`. Stop with `docker compose down`; adding `-v` also deletes the database and uploaded files.

PostgreSQL and pgAdmin use the simple logins in `docker-compose.yml` and listen on all interfaces, so do not run this stack on an untrusted network.

### Running on the host instead

Needs Node.js 22+ (see `.nvmrc`) and pnpm 10+.

```bash
pnpm install
cp apps/backend/.env.example apps/backend/.env
cp apps/client/.env.example  apps/client/.env
cp apps/admin/.env.example   apps/admin/.env
docker compose up -d --wait postgres
pnpm --filter "./packages/*" build
pnpm --filter @petlanka/backend db:generate
pnpm --filter @petlanka/backend db:migrate:deploy
pnpm --filter @petlanka/backend db:seed
pnpm dev
```

---

## Commands

### Install

```bash
pnpm install
```

### Development

```bash
pnpm dev                              # all apps
pnpm --filter @petlanka/backend dev   # backend only
pnpm --filter @petlanka/client dev    # client only
pnpm --filter @petlanka/admin dev     # admin only
```

### Build

```bash
pnpm build                            # all apps
pnpm --filter @petlanka/backend build
pnpm --filter @petlanka/client build
pnpm --filter @petlanka/admin build
```

### Typecheck

```bash
pnpm typecheck
```

### Lint

```bash
pnpm lint
pnpm lint:fix
```

### Format

```bash
pnpm format
pnpm format:check
```

### Tests

```bash
pnpm test:unit               # all unit tests
pnpm test:integration        # backend integration tests (requires PostgreSQL)
```

### E2E

```bash
pnpm --filter @petlanka/e2e install-browsers   # first time
pnpm test:e2e                                  # against the running stack
pnpm --filter @petlanka/e2e test:ui            # interactive
```

Most specs are opt-in, one flag per feature: `QA_F0` to `QA_F7`, `QA_SEARCH`, `QA_STICKY`. Run them one worker at a time, for example:

```bash
QA_F3=1 pnpm test:e2e --workers=1
```

They create made-up records in the local dev database. The `QA_F6` dashboard specs currently assume the date is July or later.

CI (GitHub Actions) runs lint, typecheck, unit and integration tests on pull requests to `master`. It does not run E2E.

---

## Environment configuration

### `apps/backend/.env`

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `PORT` | Backend port (default: `3000`) |
| `NODE_ENV` | `development` / `test` / `production` |
| `CORS_ORIGINS` | Comma-separated allowed FE origins (e.g. `http://localhost:5173,http://localhost:5174`) |
| `JWT_SECRET` | Access token signing secret (min 32 chars) |
| `JWT_REFRESH_SECRET` | Refresh token signing secret (min 32 chars) |
| `SEED_ADMIN_EMAIL` | Email for the seeded SUPER_ADMIN account |
| `SEED_ADMIN_PASSWORD` | Password for the seeded SUPER_ADMIN account |
| `OTP_IP_LIMIT` | Code requests and checks per IP per 15 minutes (default `20`) |
| `ADMIN_LOGIN_IP_LIMIT` | Admin sign-in requests per IP per 15 minutes (default `20`) |
| `UPLOAD_DIR` | Where uploaded documents are kept (default `apps/backend/uploads`) |

### `apps/client/.env` + `apps/admin/.env`

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | API base URL (default: `http://localhost:3000/api`) |

### E2E (`tests/e2e/.env`)

| Variable | Description |
|----------|-------------|
| `E2E_BASE_URL` | Backend base URL for E2E tests |
| `E2E_CLIENT_URL` | Client app URL for E2E tests |
| `E2E_ADMIN_URL` | Admin app URL for E2E tests |

---

## API

URI versioning: every route is under `/api/v1`, split into `client/*` and `admin/*`.

| Client | Admin |
|--------|-------|
| `auth` (otp/request, otp/verify, register, refresh, logout) | `auth` (login, refresh, logout) |
| `me` | `users` (admin accounts) |
| `pets` | `pets`, `owners` |
| `applications` (create, respond, documents) | `applications` (review, notes, documents), `assignments` |
| `notifications` | `notifications` |
| `settings` | `settings` |
| `health` | `dashboard`, `reports`, `health` |

### Admin roles

| Action | Super admin | Admin | Moderator |
|--------|:---:|:---:|:---:|
| Review applications, view pets | ✅ | ✅ | ✅ |
| Assign applications | ✅ | ✅ | |
| Owners and reports | ✅ | ✅ | |
| Manage admin accounts | ✅ | | |
| Change settings | ✅ | | |

Which applications a role can see is decided by `apps/backend/src/modules/applications/application-scope.ts`.

---

## Auth

Clients sign in with a one-time code; admins with email and password.

### Token flow

- Access token: 15 min JWT, sent as `Authorization: Bearer <token>`
- Refresh token: stored hashed in PostgreSQL, rotated on every use
- FE stores tokens in `localStorage`; Axios interceptor attaches the Bearer header and auto-refreshes on 401

### CORS

Allowed origins come from `CORS_ORIGINS` in `apps/backend/.env`:

```
# local dev (default)
CORS_ORIGINS=http://localhost:5173,http://localhost:5174

# production
CORS_ORIGINS=https://petlanka.lk,https://admin.petlanka.lk
```

---

## Shared packages

- `@petlanka/types`: API request and response types, role lists, upload limits (4 MB per file), NIC and phone rules, Sri Lanka province, district and city data.
- `@petlanka/i18n`: translations for `en`, `si` and `ta`.

The Vite dev servers read both from source, so no rebuild is needed during development.

---

## Not production ready yet

| Gap | Today |
|-----|-------|
| SMS / email delivery of login codes | The code is only written to the backend log |
| Payment gateway | Mocked; refused when `NODE_ENV=production` |
| Admin password reset | Not available |
| Sinhala and Tamil wording | Not reviewed by a native speaker |

---

## Monorepo conventions

- Packages use `@petlanka/` scope
- Internal packages use `workspace:*` as version
- Shared config lives in `packages/` — apps never duplicate config
- Each app has independent `typecheck`, `build`, `test`, `lint` scripts
- Turborepo orchestrates task dependencies and caching

---

## API versioning strategy

To add v2, create new controllers with `@Controller({ path: '...', version: '2' })` and register them in a module. v1 is unaffected.

---

## Future AI service

An `apps/ai-service/` app and shared types in `packages/types/` can be added without restructuring the existing apps.
