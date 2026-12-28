# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN corepack enable

# ── Install deps ──────────────────────────────────────────────────────────────
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/ ./packages/
COPY apps/backend/package.json ./apps/backend/
COPY apps/worker/package.json ./apps/worker/
RUN pnpm install --frozen-lockfile

# ── Build ─────────────────────────────────────────────────────────────────────
FROM deps AS builder
WORKDIR /app
COPY apps/backend/ ./apps/backend/
RUN pnpm --filter @petlanka/backend build
RUN pnpm --filter @petlanka/backend db:generate

# ── Runtime ───────────────────────────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/apps/backend/dist         ./dist
COPY --from=builder /app/apps/backend/package.json ./package.json
COPY --from=builder /app/apps/backend/prisma       ./prisma
COPY --from=builder /app/apps/backend/generated    ./generated
COPY --from=builder /app/node_modules              ./node_modules

EXPOSE 3000
CMD ["node", "dist/main"]
