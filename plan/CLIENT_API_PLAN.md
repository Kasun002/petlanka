# Plan: Backend API — Client + Event Architecture

## Status: PENDING

---

## Overview

This plan covers the initial client-facing API **and** the event-driven infrastructure that makes it
scale to national level. The same infrastructure serves the admin API (Phase 2).

```
 Client FE / Admin FE
        |
   Load Balancer
        |
 ┌──────┴───────┐
 │  API (HTTP)  │  ×N stateless instances — NestJS monolith
 └──────┬───────┘
        │  emits domain events (fire-and-forget — HTTP never waits on Kafka)
        ▼
 ┌─────────────┐     ┌──────────────────────────────────────────┐
 │    Kafka    │────▶│  Worker (NestJS microservice consumer)   │
 └─────────────┘     │  - Writes Notifications to DB            │
        │            │  - Dispatches SMS / Email                │
        │            │  - Writes Audit log                      │
        │            │  - (future) Generates licence PDF        │
        │            └──────────────────────────────────────────┘
        │
 ┌──────┴──────────────────┐
 │  PostgreSQL  │  Redis   │
 │  Primary DB  │  Cache   │
 └─────────────────────────┘
```

**Core rule:** HTTP responses never block on Kafka. If Kafka is unavailable, the API still returns
success and the event is silently dropped (acceptable for v1 — notification is a convenience, not
a transaction). Mark with `ponytail:` comment and upgrade to outbox pattern when reliability SLA
is defined.

---

## Monorepo Structure (additions)

```
apps/
  backend/      ✅ exists — HTTP API (NestJS)
  worker/       NEW — Kafka consumer app (NestJS microservice)
  client/       ✅ exists — React client FE
  admin/        ✅ exists — React admin FE
packages/
  types/        ✅ exists — add event + DTO types
```

### Worker monorepo setup

**`apps/worker/package.json`** (new file):
```json
{
  "name": "@petlanka/worker",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "build": "nest build",
    "dev": "nest start --watch",
    "start": "node dist/main",
    "typecheck": "tsc --noEmit",
    "db:generate": "prisma generate --schema=../backend/prisma/schema.prisma"
  },
  "dependencies": {
    "@nestjs/common": "^11.0.0",
    "@nestjs/core": "^11.0.0",
    "@nestjs/microservices": "^11.0.0",
    "@nestjs/config": "^4.0.0",
    "@petlanka/types": "workspace:*",
    "@prisma/adapter-pg": "^7.0.0",
    "@prisma/client": "^7.0.0",
    "kafkajs": "^2.2.4",
    "reflect-metadata": "^0.2.0",
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^11.0.0",
    "@nestjs/schematics": "^11.0.0",
    "@petlanka/tsconfig": "workspace:*",
    "prisma": "^7.0.0",
    "ts-node": "^10.9.2",
    "typescript": "^5.7.2"
  }
}
```

**`apps/worker/tsconfig.json`** (new file):
```json
{
  "extends": "@petlanka/tsconfig/nestjs.json",
  "compilerOptions": {
    "outDir": "./dist",
    "baseUrl": "./",
    "paths": { "@petlanka/types": ["../../packages/types/src"] }
  },
  "include": ["src/**/*"]
}
```

**`apps/worker/nest-cli.json`** (new file — required for `nest build` and `nest start --watch`):
```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": { "deleteOutDir": true }
}
```

**Add to `apps/backend/package.json` dependencies:**
```
"@nestjs/microservices": "^11.0.0",
"kafkajs": "^2.2.4"
```

**pnpm workspace** — `apps/worker` is auto-discovered via the existing `apps/*` glob in
`pnpm-workspace.yaml` (confirmed: `packages: ["apps/*", "packages/*", "tests/*"]`). No change needed.

**`turbo.json`** — existing generic `build`, `dev`, `typecheck` tasks already cover worker. No change needed.

---

## SOLID Principles

| Principle | Applied where |
|-----------|--------------|
| **S** | Each NestJS module owns one domain. `ApplicationsService` handles applications; it emits an event and stops — the notification side-effect is the Worker's concern |
| **O** | New event types → new `EventHandler` class in Worker. Zero changes to existing handlers or API services |
| **L** | All Worker event handlers implement `EventHandler<T>` — interchangeable per event type |
| **I** | API modules import only `PrismaModule` + `AuthModule` + `KafkaProducerModule`. Worker modules import only `PrismaModule` + `KafkaConsumerModule` |
| **D** | `ApplicationsService` depends on `KafkaProducerService` interface, not Kafka client directly |

---

## DB Schema Changes

### New Enums

```prisma
enum PetStatus {
  PENDING    // application submitted, awaiting review
  ACTIVE     // licence valid
  EXPIRES    // licence expiring within 30 days
  EXPIRED    // licence past expiry date
}

enum PetSpecies {
  DOG
  CAT
  BIRD
  RABBIT
  OTHER
}

enum ApplicationStatus {
  PENDING
  INFO_REQUIRED
  APPROVED
  REJECTED
}

enum ApplicationType {
  NEW
  RENEWAL
}

enum NotificationType {
  ACTION
  REMINDER
  SUCCESS
  INFO
}
```

### New Models

```prisma
model Pet {
  id               String        @id @default(cuid())
  userId           String
  user             User          @relation("UserPets", fields: [userId], references: [id], onDelete: Cascade)
  name             String
  species          PetSpecies
  breed            String
  dob              DateTime
  microchip        String?
  status           PetStatus     @default(PENDING)
  licenceNumber    String?       @unique
  licenceIssuedAt  DateTime?
  licenceExpiresAt DateTime?
  applications     Application[]
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt

  @@index([userId])
  @@index([status])
}

model Application {
  id            String              @id @default(cuid())
  userId        String
  user          User                @relation("UserApplications", fields: [userId], references: [id], onDelete: Cascade)
  petId         String
  pet           Pet                 @relation(fields: [petId], references: [id], onDelete: Cascade)
  type          ApplicationType     @default(NEW)
  status        ApplicationStatus   @default(PENDING)
  officerNotes  OfficerNote[]
  responses     ApplicationResponse[]
  submittedAt   DateTime            @default(now())
  updatedAt     DateTime            @updatedAt

  @@index([userId])
  @@index([petId])
  @@index([status])
}

model OfficerNote {
  id            String      @id @default(cuid())
  applicationId String
  application   Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  adminId       String?     // null = system-generated
  text          String
  createdAt     DateTime    @default(now())

  @@index([applicationId])
}

model ApplicationResponse {
  id            String      @id @default(cuid())
  applicationId String
  application   Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  text          String
  createdAt     DateTime    @default(now())

  @@index([applicationId])
}

model Notification {
  id        String           @id @default(cuid())
  userId    String
  user      User             @relation("UserNotifications", fields: [userId], references: [id], onDelete: Cascade)
  type      NotificationType
  title     String
  body      String
  route     String           // FE route: /applications/:id or /pets/:id
  read      Boolean          @default(false)
  createdAt DateTime         @default(now())

  @@index([userId])
  @@index([userId, read])   // fast unread count query
}

// Idempotency guard for Worker — prevents duplicate processing on Kafka rebalance/restart
// ponytail: no cleanup — add a cron to DELETE WHERE processedAt < NOW() - INTERVAL '7 days'
//           when table size becomes a concern
model ProcessedEvent {
  eventId     String   @id   // UUID from event envelope
  processedAt DateTime @default(now())
}
```

### User model additions

```prisma
// Add to existing User model:
pets          Pet[]          @relation("UserPets")
applications  Application[]  @relation("UserApplications")
notifications Notification[] @relation("UserNotifications")
```

### Migration

```bash
pnpm --filter @petlanka/backend db:migrate
# name: add_pet_application_notification_tables
```

---

## Kafka Event Contracts

### Topic

`petlanka.domain-events`

> ponytail: single topic with eventType discriminator — split into per-domain topics
> (`petlanka.applications`, `petlanka.licences`) when consumer-group throughput demands it

### Event Envelope (`@petlanka/types`)

```ts
export interface DomainEvent<T = unknown> {
  eventId: string;       // UUID — used for idempotency in Worker
  eventType: string;     // discriminator — see EventType enum below
  source: 'api';         // future: 'admin' | 'cron'
  occurredAt: string;    // ISO 8601
  payload: T;
}

export enum EventType {
  APPLICATION_CREATED        = 'application.created',
  APPLICATION_STATUS_CHANGED = 'application.status.changed',
  LICENCE_ISSUED             = 'licence.issued',
  USER_REGISTERED            = 'user.registered',
}
```

### Event Payloads

```ts
export interface ApplicationCreatedPayload {
  applicationId: string;
  userId: string;
  petName: string;
  petSpecies: string;
}

export interface ApplicationStatusChangedPayload {
  applicationId: string;
  userId: string;
  petName: string;
  fromStatus: string;
  toStatus: string;
  officerNoteText?: string;   // set when toStatus === INFO_REQUIRED
}

export interface LicenceIssuedPayload {
  applicationId: string;
  petId: string;
  userId: string;
  licenceNumber: string;
  expiresAt: string;
}

export interface UserRegisteredPayload {
  userId: string;
  phone?: string;
  email?: string;
}
```

### Who Emits → Who Consumes

| Event | Emitted by | Consumed by | Action |
|-------|-----------|-------------|--------|
| `application.created` | `ApplicationsService` | `ApplicationCreatedHandler` | Create ACTION notification |
| `application.status.changed` | `ApplicationsService` (future: admin API) | `ApplicationStatusChangedHandler` | Create notification + (future) SMS |
| `licence.issued` | `ApplicationsService` (future: admin API) | `LicenceIssuedHandler` | Create SUCCESS notification + (future) PDF |
| `user.registered` | `ClientAuthController` (modified) | `UserRegisteredHandler` | Write audit log |

### Kafka Resilience Policy

Event emit is **fire-and-forget** — wrapped in `try/catch`, failure logged but never rethrows.
HTTP response is never blocked on Kafka availability.

```ts
// KafkaProducerService pattern
async emit<T>(event: DomainEvent<T>): Promise<void> {
  try {
    await this.client.emit(KAFKA_TOPIC, event);
  } catch (err) {
    // ponytail: fire-and-forget — upgrade to transactional outbox pattern
    // when notification delivery SLA is formally defined
    this.logger.error('Kafka emit failed', err);
  }
}
```

---

## Security: `ClientTypeGuard`

The existing `JwtStrategy` validates both `client` and `admin` tokens. Without a guard, an admin JWT
can call client endpoints. Add a lightweight guard to all client controllers:

```ts
// apps/backend/src/modules/auth/guards/client-type.guard.ts
@Injectable()
export class ClientTypeGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const user = ctx.switchToHttp().getRequest<{ user: AuthenticatedUser }>().user;
    return user?.type === 'client';
  }
}
```

Apply to every client controller class:
```ts
@UseGuards(JwtGuard, ClientTypeGuard)
@Controller({ path: 'client/users', version: '1' })
export class UsersController { ... }
```

Export `ClientTypeGuard` from `AuthModule`.

---

## API Contract

All routes: `Authorization: Bearer <accessToken>` required. Base: `/api/v1/client/`.
All client controllers: `@UseGuards(JwtGuard, ClientTypeGuard)`.

### Users

| Method | Path | Description |
|--------|------|-------------|
| GET | `/users/me` | Own profile |
| PATCH | `/users/me` | Update profile (NIC field ignored even if sent) |

**GET /me response:**
```json
{
  "id": "cuid",
  "fullName": "Kasun Perera",
  "nic": "123456789V",
  "phone": "+94771234567",
  "email": "kasun@example.com",
  "province": "Western",
  "district": "Colombo",
  "city": "Colombo 03",
  "streetAddress": "12/3 Galle Road"
}
```

**`UpdateProfileDto`** — reuses `SriLankaAddressConstraint` from
`modules/address/dto/address.dto.ts` (already validates province/district/city combination):
```ts
export class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(2)   fullName?: string;
  @IsOptional() @Matches(SL_PHONE_REGEX)    phone?: string;
  @IsOptional() @IsEmail()                  email?: string;
  @IsOptional() @IsString()                 province?: string;
  @IsOptional() @IsString()                 district?: string;
  @IsOptional() @IsString()
  @ValidateIf((o) => !!(o.province || o.district || o.city))
  @Validate(SriLankaAddressConstraint)      city?: string;
  @IsOptional() @IsString()                 streetAddress?: string;
}
```

> `SL_PHONE_REGEX` already exists in `@petlanka/types`. `SriLankaAddressConstraint` already
> exists in `modules/address/dto/address.dto.ts`. No new validation code needed.

**`PATCH /me` response** — returns the updated full profile (same shape as `GET /me`):
```ts
// users.service.ts
async updateMe(userId: string, dto: UpdateProfileDto): Promise<UserProfileDto> {
  return this.prisma.user.update({
    where: { id: userId },
    data: dto,  // nic is not in UpdateProfileDto so it can never be overwritten
    select: { id: true, fullName: true, nic: true, phone: true, email: true,
              province: true, district: true, city: true, streetAddress: true },
  });
}
```

---

### Pets

| Method | Path | Description |
|--------|------|-------------|
| GET | `/pets` | List own pets |
| GET | `/pets/:id` | Pet detail + application history |

`GET /pets/:id` — 404 if pet not found, 403 if `pet.userId !== currentUser.id`.

---

### Applications

| Method | Path | Description |
|--------|------|-------------|
| GET | `/applications` | List own applications |
| GET | `/applications/:id` | Detail + officerNotes + responses |
| POST | `/applications` | Submit application (NEW or RENEWAL) |
| POST | `/applications/:id/respond` | Reply to INFO_REQUIRED |

**`POST /applications` DTO — handles both NEW and RENEWAL:**

```ts
export class CreateApplicationDto {
  // For RENEWAL: provide existing petId. Pet must belong to current user.
  @IsOptional() @IsString()
  petId?: string;

  // Required only when petId is not provided (NEW application creates a new pet)
  @ValidateIf((o) => !o.petId)
  @IsString() @MinLength(1)
  petName?: string;

  @ValidateIf((o) => !o.petId)
  @IsEnum(PetSpecies)
  species?: PetSpecies;

  @ValidateIf((o) => !o.petId)
  @IsString()
  breed?: string;

  @ValidateIf((o) => !o.petId)
  @IsDateString()
  dob?: string;

  @IsOptional() @IsString()
  microchip?: string;
}
```

**Service logic:**
```
if dto.petId provided:
  → verify pet belongs to current user (403 otherwise)
  → type = RENEWAL
  → INSERT Application only
else:
  → Prisma transaction:
      INSERT Pet (status: PENDING)
      INSERT Application (type: NEW, status: PENDING, petId: new pet)
emit application.created event (outside tx, fire-and-forget)
```

**POST /applications response:** `201 Created`
```json
{ "id": "cuid", "petId": "cuid", "type": "NEW", "status": "PENDING" }
```

**`POST /applications/:id/respond`:**
- 404 if not found
- 403 if `application.userId !== currentUser.id`
- 403 if `application.status !== INFO_REQUIRED`
- Appends to `ApplicationResponse[]`

```ts
// respond-application.dto.ts
export class RespondApplicationDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  declare text: string;
}
```

Returns `201 Created` with the created response:
```json
{ "id": "cuid", "text": "Certificate attached.", "createdAt": "..." }
```

---

### Notifications

| Method | Path | Description |
|--------|------|-------------|
| GET | `/notifications` | Newest first, 50 max |
| PATCH | `/notifications/read-all` | Mark all read (**register BEFORE `/:id/read`**) |
| PATCH | `/notifications/:id/read` | Mark single read |

---

## HTTP Error Conventions

| Scenario | Status |
|----------|--------|
| Resource not found | 404 |
| Resource belongs to another user | 403 |
| Application not in INFO_REQUIRED when responding | 403 |
| Admin JWT used on client endpoint | 403 (ClientTypeGuard) |
| Validation failure | 400 (auto via ValidationPipe) |
| Expired/invalid JWT | 401 (auto via JwtGuard) |

---

## Module Architecture

### API (`apps/backend`)

```
modules/
  client/
    auth/                 ✅ exists (modified: emit user.registered event)
    health/               ✅ exists
    users/
      users.module.ts
      users.controller.ts   GET /me, PATCH /me
      users.service.ts
      dto/update-profile.dto.ts
    pets/
      pets.module.ts
      pets.controller.ts    GET /, GET /:id
      pets.service.ts
    applications/
      applications.module.ts
      applications.controller.ts
      applications.service.ts
      dto/create-application.dto.ts
      dto/respond-application.dto.ts
    notifications/
      notifications.module.ts
      notifications.controller.ts
      notifications.service.ts
  auth/
    guards/
      client-type.guard.ts  NEW — added to AuthModule exports
  shared/
    kafka/
      kafka-producer.module.ts    // global KafkaModule wrapper
      kafka-producer.service.ts   // emit(event: DomainEvent) — fire-and-forget
```

**Update `client.module.ts`:**
```ts
imports: [ClientHealthModule, AuthModule, UsersModule, PetsModule,
          ApplicationsModule, NotificationsModule]
```

**`KafkaProducerModule`** registered globally in `AppModule`.

**`KafkaProducerModule` full setup:**
```ts
// kafka-producer.module.ts
@Module({
  imports: [
    ClientsModule.registerAsync([{
      name: 'KAFKA_CLIENT',
      useFactory: (config: ConfigService) => ({
        transport: Transport.KAFKA,
        options: {
          client: { brokers: [config.getOrThrow('KAFKA_BROKER')] },
        },
      }),
      inject: [ConfigService],
    }]),
  ],
  providers: [KafkaProducerService],
  exports: [KafkaProducerService],
})
export class KafkaProducerModule {}

// kafka-producer.service.ts
@Injectable()
export class KafkaProducerService implements OnModuleInit {
  private readonly logger = new Logger(KafkaProducerService.name);

  constructor(@Inject('KAFKA_CLIENT') private readonly client: ClientKafka) {}

  async onModuleInit() {
    await this.client.connect();
  }

  async emit<T>(event: DomainEvent<T>): Promise<void> {
    try {
      this.client.emit('petlanka.domain-events', {
        key: event.eventType,
        value: JSON.stringify(event),
      });
    } catch (err) {
      // ponytail: fire-and-forget — upgrade to transactional outbox pattern
      // when notification delivery SLA is formally defined
      this.logger.error('Kafka emit failed', err);
    }
  }
}
```

**`eventId` generation** — use Node.js built-in, no package needed:
```ts
import { randomUUID } from 'crypto';

const event: DomainEvent<ApplicationCreatedPayload> = {
  eventId: randomUUID(),
  eventType: EventType.APPLICATION_CREATED,
  source: 'api',
  occurredAt: new Date().toISOString(),
  payload: { ... },
};
```

### Worker (`apps/worker`)

```
apps/worker/src/
  main.ts                       // NestJS microservice bootstrap (no HTTP)
  app.module.ts
  handlers/
    application-created.handler.ts
    application-status-changed.handler.ts
    licence-issued.handler.ts
    user-registered.handler.ts
  shared/
    idempotency/
      idempotency.service.ts    // isProcessed(eventId) + markProcessed(eventId)
    prisma/
      prisma.module.ts          // same pattern as backend
      prisma.service.ts
```

**NestJS Kafka consumer wiring** — handlers use `@EventPattern` from `@nestjs/microservices`:
```ts
// application-created.handler.ts
@Controller()
export class ApplicationCreatedHandler {
  constructor(
    private readonly idempotency: IdempotencyService,
    private readonly prisma: PrismaService,
  ) {}

  @EventPattern(EventType.APPLICATION_CREATED)
  async handle(@Payload() raw: string): Promise<void> {
    const event = JSON.parse(raw) as DomainEvent<ApplicationCreatedPayload>;
    if (await this.idempotency.isProcessed(event.eventId)) return;

    await this.prisma.notification.create({
      data: {
        userId: event.payload.userId,
        type: 'ACTION',
        title: 'Application submitted',
        body: `Your application for ${event.payload.petName} is under review.`,
        route: `/applications/${event.payload.applicationId}`,
      },
    });

    await this.idempotency.markProcessed(event.eventId);
  }
}
```

> `@Payload()` receives the raw Kafka message value as a string — parse with `JSON.parse`.
> Register every handler class as a `controller` in `AppModule` (not `provider`).

**`app.module.ts` for worker:**
```ts
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule],
  controllers: [
    ApplicationCreatedHandler,
    ApplicationStatusChangedHandler,
    LicenceIssuedHandler,
    UserRegisteredHandler,
  ],
  providers: [IdempotencyService],
})
export class AppModule {}
```

**Handler contract:**
```ts
// Not enforced by NestJS — documented convention only
// Each handler class has one @EventPattern method: handle(@Payload() raw: string)
```

Each handler:
1. Parse raw string → `DomainEvent<T>`
2. `idempotencyService.isProcessed(event.eventId)` → return early if true
3. Business logic (write Notification, audit log, etc.)
4. `idempotencyService.markProcessed(event.eventId)`

**`main.ts` bootstrap:**
```ts
const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
  transport: Transport.KAFKA,
  options: {
    client: { brokers: [process.env.KAFKA_BROKER ?? 'localhost:9092'] },
    consumer: { groupId: 'petlanka-worker' },
  },
});
await app.listen();
```

---

## `@petlanka/types` Additions

**`packages/types/src/client.ts`** — DTO types (UserProfileDto, PetSummaryDto, ApplicationSummaryDto, etc.)

**`packages/types/src/events.ts`** — DomainEvent envelope, EventType enum, all payload interfaces

Export both from `packages/types/src/index.ts`.

---

## FE: `AuthContext` + `GET /me` Integration

**Current gap:** `OtpVerifyPage` stores `{ id: '', type: 'client' }` (line 52) because the user's
real `id` and `fullName` aren't known at token time. `AppShell` hardcodes `name = 'there'`.

**Fix — extend `AuthContext`:**
```ts
interface AuthCtx {
  user: AuthenticatedUser | null;
  profile: UserProfileDto | null;          // NEW
  setAuth: (...) => void;
  setProfile: (p: UserProfileDto) => void; // NEW
  clearAuth: () => void;
}
```

**Where `GET /me` is called:**
Add a `useEffect` in `AppShell` that fires once on mount when `user` is set but `profile` is null:
```ts
useEffect(() => {
  if (user && !profile) {
    getMe().then(setProfile).catch(() => clearAuth()); // 401 = token invalid, force logout
  }
}, [user]);
```

`AppShell` greeting becomes: `profile?.fullName ?? 'there'`

`OtpVerifyPage` — no change needed. JWT `sub` will be resolved via `GET /me` on first `AppShell` mount.

**`profile` is NOT persisted to `localStorage`** — intentional. On page refresh, `user` is
restored from localStorage, `profile` is null, and `AppShell` calls `GET /me` again on mount.
This keeps the profile always fresh without stale cache issues.

> This also resolves the ponytail comment on line 52 of `OtpVerifyPage`.

---

## Docker — Strategy

```
Local dev:   infra in Docker  +  apps on host (pnpm dev)
Production:  everything in Docker (one Dockerfile per app)
```

Apps run on the host in development because:
- Hot-reload through Docker volume mounts is noticeably slower
- No Dockerfiles needed to start developing — just `docker compose up -d` for infra
- The existing pattern in this repo already follows this approach (postgres runs in Docker, apps on host)

---

## Docker — Local Development (infra only)

### `docker-compose.yml` additions

Extend the existing file with Redis, Kafka, and kafka-ui:

```yaml
services:
  # --- existing: postgres, postgres_test, pgadmin (unchanged) ---

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  kafka:
    image: bitnami/kafka:3.7
    ports:
      - "9092:9092"   # EXTERNAL — host apps (API, Worker on host) connect here
    environment:
      KAFKA_CFG_NODE_ID: 1
      KAFKA_CFG_PROCESS_ROLES: broker,controller
      KAFKA_CFG_CONTROLLER_QUORUM_VOTERS: 1@kafka:9093
      # INTERNAL: container-to-container (kafka-ui → kafka)
      # EXTERNAL: host-to-container  (API/Worker on host → kafka)
      KAFKA_CFG_LISTENERS: INTERNAL://:29092,EXTERNAL://:9092,CONTROLLER://:9093
      KAFKA_CFG_ADVERTISED_LISTENERS: INTERNAL://kafka:29092,EXTERNAL://localhost:9092
      KAFKA_CFG_LISTENER_SECURITY_PROTOCOL_MAP: INTERNAL:PLAINTEXT,EXTERNAL:PLAINTEXT,CONTROLLER:PLAINTEXT
      KAFKA_CFG_INTER_BROKER_LISTENER_NAME: INTERNAL
      KAFKA_CFG_CONTROLLER_LISTENER_NAMES: CONTROLLER
      KAFKA_CFG_AUTO_CREATE_TOPICS_ENABLE: "true"
    healthcheck:
      test: ["CMD-SHELL", "kafka-topics.sh --bootstrap-server localhost:9092 --list"]
      interval: 10s
      timeout: 5s
      retries: 10
    volumes:
      - kafka_data:/bitnami/kafka

  kafka-ui:
    image: provectuslabs/kafka-ui:latest
    ports:
      - "8080:8080"
    environment:
      KAFKA_CLUSTERS_0_NAME: local
      KAFKA_CLUSTERS_0_BOOTSTRAPSERVERS: kafka:29092   # INTERNAL — container to container
    depends_on:
      kafka:
        condition: service_healthy

volumes:
  postgres_data:    # existing
  kafka_data:       # new
```

### Environment variable files

**`apps/backend/.env.example`** (new — copy to `.env` to run locally):
```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/petlanka_dev
REDIS_URL=redis://localhost:6379
KAFKA_BROKER=localhost:9092
JWT_SECRET=dev-secret-change-in-prod
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
PORT=3000
```

**`apps/worker/.env.example`** (new):
```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/petlanka_dev
KAFKA_BROKER=localhost:9092
```

### Local dev workflow

```bash
# 1. Start infra (postgres, redis, kafka, kafka-ui, pgadmin)
docker compose up -d

# 2. Install deps (first time / after package changes)
pnpm install

# 3. Run DB migration
pnpm --filter @petlanka/backend db:migrate

# 4. Start API  (terminal 1) — http://localhost:3000
pnpm --filter @petlanka/backend dev

# 5. Start Worker (terminal 2) — no HTTP port, Kafka consumer
pnpm --filter @petlanka/worker dev

# 6. Start client FE (terminal 3) — http://localhost:5173
pnpm --filter @petlanka/client dev

# 7. Start admin FE (terminal 4) — http://localhost:5174
pnpm --filter @petlanka/admin dev

# Browse Kafka messages
open http://localhost:8080

# Browse DB
open http://localhost:5050   # pgadmin (admin@petlanka.com / admin)
```

---

## Docker — Production Dockerfiles

All Dockerfiles live at the app level and are built from the **monorepo root** (required because
workspace packages like `@petlanka/types` and `@petlanka/i18n` live outside the app directory).

### Root `.dockerignore` (new file at repo root)

```
node_modules
.git
.turbo
**/dist
**/generated
**/.env
**/*.local
**/coverage
**/node_modules
```

This single file at the root is respected when Docker builds with the monorepo root as context.

---

### `apps/backend/Dockerfile`

```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN corepack enable

# ── Install all deps (cached layer) ──────────────────────────────────────────
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/ ./packages/
COPY apps/backend/package.json ./apps/backend/
COPY apps/worker/package.json ./apps/worker/
RUN pnpm install --frozen-lockfile

# ── Build ─────────────────────────────────────────────────────────────────────
FROM deps AS builder
COPY apps/backend/ ./apps/backend/
RUN pnpm --filter @petlanka/backend build
RUN pnpm --filter @petlanka/backend db:generate

# ── Runtime image ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/apps/backend/dist          ./dist
COPY --from=builder /app/apps/backend/package.json  ./package.json
COPY --from=builder /app/apps/backend/prisma        ./prisma
COPY --from=builder /app/apps/backend/generated     ./generated
COPY --from=builder /app/node_modules               ./node_modules

EXPOSE 3000
CMD ["node", "dist/main"]
```

---

### `apps/worker/Dockerfile`

> Worker uses the same Prisma schema as backend. The schema lives in `apps/backend/prisma/`.
> Both `apps/backend/` and `apps/worker/` must be copied into the builder so `db:generate` can
> resolve the schema path (`../backend/prisma/schema.prisma`).

```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/ ./packages/
COPY apps/backend/package.json ./apps/backend/   # needed so pnpm resolves workspace deps
COPY apps/worker/package.json  ./apps/worker/
RUN pnpm install --frozen-lockfile

FROM deps AS builder
WORKDIR /app
# Copy backend prisma schema so db:generate can resolve it
COPY apps/backend/prisma/ ./apps/backend/prisma/
COPY apps/worker/ ./apps/worker/
RUN pnpm --filter @petlanka/worker db:generate
RUN pnpm --filter @petlanka/worker build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/apps/worker/dist          ./dist
COPY --from=builder /app/apps/worker/package.json  ./package.json
COPY --from=builder /app/apps/worker/generated     ./generated
COPY --from=builder /app/node_modules              ./node_modules

# Worker has no HTTP port — pure Kafka consumer
CMD ["node", "dist/main"]
```

---

### `apps/client/Dockerfile`

Vite builds a static `dist/` — served by nginx in production.

```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/ ./packages/
COPY apps/client/package.json ./apps/client/
RUN pnpm install --frozen-lockfile

FROM deps AS builder
COPY apps/client/ ./apps/client/
RUN pnpm --filter @petlanka/client build

FROM nginx:1.27-alpine AS runner
COPY --from=builder /app/apps/client/dist /usr/share/nginx/html

# SPA routing: redirect all 404s back to index.html
COPY apps/client/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

**`apps/client/nginx.conf`** (new file — required for React Router to work):
```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets aggressively; index.html must not be cached
    location ~* \.(js|css|png|jpg|svg|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location = /index.html {
        add_header Cache-Control "no-cache";
    }
}
```

---

### `apps/admin/Dockerfile`

Identical pattern to client — only the filter name differs:

```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/ ./packages/
COPY apps/admin/package.json ./apps/admin/
RUN pnpm install --frozen-lockfile

FROM deps AS builder
COPY apps/admin/ ./apps/admin/
RUN pnpm --filter @petlanka/admin build

FROM nginx:1.27-alpine AS runner
COPY --from=builder /app/apps/admin/dist /usr/share/nginx/html
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

**`apps/admin/nginx.conf`** — same content as `apps/client/nginx.conf`.

---

## Deployment

### Build commands (CI)

```bash
# Always build from the monorepo root — workspace packages must be on the COPY path
docker build -f apps/backend/Dockerfile -t petlanka-api:latest .
docker build -f apps/worker/Dockerfile  -t petlanka-worker:latest .
docker build -f apps/client/Dockerfile  -t petlanka-client:latest .
docker build -f apps/admin/Dockerfile   -t petlanka-admin:latest .
```

### New files created by this plan

| File | Purpose |
|------|---------|
| `apps/backend/Dockerfile` | Production API image (NestJS → node) |
| `apps/worker/Dockerfile` | Production Worker image (NestJS → node, no HTTP port) |
| `apps/client/Dockerfile` | Production client FE image (Vite build → nginx) |
| `apps/admin/Dockerfile` | Production admin FE image (Vite build → nginx) |
| `apps/client/nginx.conf` | SPA fallback routing — required for React Router |
| `apps/admin/nginx.conf` | Same as client nginx.conf |
| `.dockerignore` | Root-level — excludes `node_modules`, `.git`, `dist`, `.env` |

### Scaling

| Service | Scale strategy |
|---------|---------------|
| API | Horizontal — multiple stateless instances behind load balancer |
| Worker | Horizontal — Kafka consumer group auto-rebalances. Scale = add instances |
| PostgreSQL | Vertical first. Add read replica when analytics queries hit primary |
| Redis | Single instance. Sentinel for HA when needed |
| Kafka | Single broker for v1. Add brokers + partitions when throughput demands |

### Deployment order (CI/CD)

```
1. pnpm --filter @petlanka/backend db:migrate:deploy   (run before any new instance starts)
2. Deploy Worker instances first (consumers ready before producers restart)
3. Deploy API instances — rolling, zero-downtime
```

---

## Admin API Applicability

Same infrastructure, zero changes required:

| Component | Client | Admin |
|-----------|--------|-------|
| PostgreSQL | shared | shared |
| Redis | shared, namespaced keys | shared |
| Kafka topic | `petlanka.domain-events`, `source: 'api'` | same topic, `source: 'admin'` |
| Worker | same consumer group | same consumer group |
| `ClientTypeGuard` | ✅ blocks admin tokens | n/a (admin uses `RolesGuard`) |

Admin API will add: `PATCH /api/v1/admin/applications/:id/status` → emits
`application.status.changed` → same Worker handler creates notification for the citizen.

---

## Modified Files (existing)

| File | Change |
|------|--------|
| `apps/backend/src/modules/client/auth/client-auth.controller.ts` | Emit `user.registered` event after successful register |
| `apps/backend/src/modules/auth/auth.module.ts` | Export `ClientTypeGuard` |
| `apps/backend/src/app.module.ts` | Import `KafkaProducerModule` as global |
| `apps/client/src/context/AuthContext.tsx` | Add `profile` state + `setProfile` |
| `apps/client/src/layouts/AppShell.tsx` | Call `GET /me` on mount, use `profile.fullName` |
| `docker-compose.yml` | Add Redis, Kafka, kafka-ui services |
| `packages/types/src/index.ts` | Export new `client.ts` and `events.ts` |

**New files:**

| File | Purpose |
|------|---------|
| `apps/backend/Dockerfile` | Production API image |
| `apps/worker/Dockerfile` | Production Worker image |
| `apps/client/Dockerfile` | Production client FE image |
| `apps/admin/Dockerfile` | Production admin FE image |
| `apps/client/nginx.conf` | SPA routing (React Router) |
| `apps/admin/nginx.conf` | SPA routing (React Router) |
| `.dockerignore` | Exclude node_modules / .git / dist from build context |
| `apps/backend/.env.example` | Documented env vars for backend |
| `apps/worker/.env.example` | Documented env vars for worker |

---

## Implementation Sequence

| Step | Task |
|------|------|
| 1 | Schema: add enums + 5 models, update User relations |
| 2 | Migration: `db:migrate` |
| 3 | Types: `client.ts` + `events.ts` in `@petlanka/types` |
| 4 | Docker: extend `docker-compose.yml` with Redis + Kafka + kafka-ui; add `.dockerignore`; add `.env.example` files |
| 4b | Write Dockerfiles for `backend`, `worker`, `client`, `admin`; add `nginx.conf` for FE apps |
| 5 | `apps/worker/package.json` + `tsconfig.json` + `nest-cli.json` setup |
| 6 | `KafkaProducerModule` (`ClientsModule.registerAsync`) + `KafkaProducerService` (`emit` via `ClientKafka`) |
| 7 | `ClientTypeGuard` → add to `AuthModule` exports |
| 8 | Users module: `GET /me`, `PATCH /me` (reuse `SriLankaAddressConstraint`) |
| 9 | Pets module: `GET /pets`, `GET /pets/:id` |
| 10 | Applications module: `POST /`, `GET /`, `GET /:id`, `POST /:id/respond` |
| 11 | Notifications module: `GET /`, `PATCH /read-all`, `PATCH /:id/read` |
| 12 | Modify `ClientAuthController` to emit `user.registered` |
| 13 | Worker: bootstrap + `IdempotencyService` + 4 event handlers |
| 14 | FE: extend `AuthContext` with `profile` + `setProfile` |
| 15 | FE: `AppShell` calls `GET /me` on mount |
| 16 | FE: replace `import data from '../data/x.json'` per page |

---

## Ponytail Notes

- `ponytail: fire-and-forget Kafka emit — upgrade to transactional outbox (store event in DB within same tx, separate process polls and delivers) when notification delivery SLA is defined`
- `ponytail: single Kafka topic petlanka.domain-events — split per-domain when consumer throughput demands it`
- `ponytail: EXPIRES status set manually — add @nestjs/schedule cron to scan Pet.licenceExpiresAt within 30 days when licence volume justifies it`
- `ponytail: no pagination on list endpoints — add cursor-based pagination when user pet/application count > 50`
- `ponytail: Redis cache not wired in v1 — add cache-aside on GET /pets and GET /me when DB read latency shows in metrics`
- `ponytail: SMS/email dispatch logs to console in Worker — integrate MSG91 or Vonage when delivery provider is chosen`
- `ponytail: ProcessedEvent table has no cleanup — add DELETE WHERE processedAt < NOW() - INTERVAL '7 days' cron when table size becomes a concern`
- `ponytail: single Kafka broker in docker-compose — add broker replicas + increase partition count when prod cluster is provisioned`

---

## Verification Checklist

- [ ] `docker compose up -d` starts all 6 services cleanly (postgres, redis, kafka, kafka-ui, pgadmin, postgres_test)
- [ ] `docker build -f apps/backend/Dockerfile -t petlanka-api .` succeeds from repo root
- [ ] `docker build -f apps/worker/Dockerfile -t petlanka-worker .` succeeds from repo root
- [ ] `docker build -f apps/client/Dockerfile -t petlanka-client .` succeeds from repo root
- [ ] `docker build -f apps/admin/Dockerfile -t petlanka-admin .` succeeds from repo root
- [ ] Navigating directly to `/pets` in the client container returns `index.html` (nginx SPA routing works)
- [ ] `kafka-ui` at `localhost:8080` shows `petlanka.domain-events` topic after first emit
- [ ] `db:migrate` runs clean
- [ ] `GET /api/v1/client/users/me` returns all profile fields
- [ ] `PATCH /api/v1/client/users/me` with invalid province/district/city returns 400
- [ ] `GET /api/v1/client/pets` returns only the calling user's pets (not other users')
- [ ] `GET /api/v1/client/pets/:id` returns 403 for another user's pet
- [ ] `POST /api/v1/client/applications` (NEW) creates Pet + Application in one tx; both roll back on error
- [ ] `POST /api/v1/client/applications` (RENEWAL) with another user's `petId` returns 403
- [ ] `POST /api/v1/client/applications` emits event visible in kafka-ui
- [ ] Worker `ApplicationCreatedHandler` writes a Notification row
- [ ] Worker skips duplicate: same `eventId` sent twice → only one Notification row
- [ ] `POST /api/v1/client/applications/:id/respond` returns 403 if status !== INFO_REQUIRED
- [ ] `PATCH /notifications/read-all` resolves before `/:id/read` (NestJS route order matters)
- [ ] Admin JWT calling `GET /api/v1/client/users/me` returns 403 (ClientTypeGuard)
- [ ] All endpoints return 401 without JWT
- [ ] Worker restarts cleanly — no duplicate Notifications after reprocess
- [ ] `AppShell` greeting shows `profile.fullName` after `GET /me` resolves
- [ ] `pnpm --filter @petlanka/backend build` passes
- [ ] `pnpm --filter @petlanka/worker build` passes
