# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN corepack enable

# ── Install deps ──────────────────────────────────────────────────────────────
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/ ./packages/
COPY apps/backend/package.json ./apps/backend/
COPY apps/worker/package.json  ./apps/worker/
RUN pnpm install --frozen-lockfile

# ── Build ─────────────────────────────────────────────────────────────────────
FROM deps AS builder
WORKDIR /app
# Copy backend prisma schema so db:generate can resolve ../backend/prisma/schema.prisma
COPY apps/backend/prisma/ ./apps/backend/prisma/
COPY apps/worker/ ./apps/worker/
RUN pnpm --filter @petlanka/worker db:generate
RUN pnpm --filter @petlanka/worker build

# ── Runtime ───────────────────────────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/apps/worker/dist         ./dist
COPY --from=builder /app/apps/worker/package.json ./package.json
COPY --from=builder /app/apps/worker/generated    ./generated
COPY --from=builder /app/node_modules             ./node_modules

# No HTTP port — pure Kafka consumer
CMD ["node", "dist/main"]
