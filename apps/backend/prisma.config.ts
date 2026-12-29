import { defineConfig } from 'prisma/config';

// Variables already set (docker compose, CI) win; .env is optional.
try {
  process.loadEnvFile();
} catch {
  // no .env file
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // empty string keeps `prisma generate` working without a database URL
  datasource: { url: process.env['DATABASE_URL'] ?? '' },
});
