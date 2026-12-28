---
name: be-standards
description: Petlanka backend engineering standards (NestJS 11, Prisma 7, TypeScript). Use when writing or reviewing anything in apps/backend or packages/types.
---
# Backend standards

## Hard limit
No file over **200 lines** (blank lines and comments excluded), tests included. Lint enforces it. Split by responsibility; never disable the rule.

## Structure
- One feature, one module. `modules/<domain>/` holds the service; admin and client controllers stay in `modules/admin/<domain>` and `modules/client/<domain>`.
- Controllers: routing, guards, DTOs, mapping only. Business rules live in services. No Prisma calls in controllers.
- Constructor injection; export only what another module needs. No circular imports or `forwardRef` workarounds.
- Read config through `ConfigService`, not scattered `process.env`. Fail at startup if a required secret is missing.

## API
- DTO class with class-validator for every body, query and param. The global pipe should use `whitelist`, `forbidNonWhitelisted` and `transform`; main.ts has only `whitelist` today, add the others with the first feature.
- Throw Nest HTTP exceptions (`NotFoundException`, `ConflictException`...). Never return errors with 200 or leak stack traces or Prisma messages.
- Return response types from `@petlanka/types`; never return a Prisma model with `passwordHash`, tokens or OTP data.
- List endpoints are paginated with a capped page size.

## Security
- Every non-public route has `JwtGuard`, plus `RolesGuard` for admin.
- Check ownership in the query (`where: { id, userId }`), not after loading. A client token must not reach admin routes.
- Uploads: check size and file content type, generate the stored name, never serve them without auth.
- Never log OTPs, tokens or NIC numbers outside local dev.

## Data
- Schema changes go through `prisma migrate dev` with a descriptive name; never edit an applied migration.
- `$transaction` for writes that must succeed together. Index foreign keys and filter columns. Use `select`; no queries in loops.

## TypeScript and tests
- No `any`, no non-null `!` without a reason, explicit return types on exported functions.
- Failing spec first. Cover the success path, validation, not found and someone else's record.
- Check NestJS and Prisma APIs with Context7 before using them.
