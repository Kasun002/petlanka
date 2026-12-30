import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  expect,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
} from '@playwright/test';
import { adminUrl, open, root, storage } from '../client/f2-pets.helpers';

export const out = `${root}/qa-artifacts/f6-dashboard-owners-reports`;
export const PORT = 3106;
export const api = `http://localhost:${PORT}/api/v1`;
export const BOSS = { email: 'admin@petlanka.lk', password: 'changeme123!' };
export const LONG_NAME =
  'Wickramasinghearachchige Don Bartholomeusz Sirimewan Padmakumara Jayawardhanapura';
export const BOX = 'petlanka-qaf6-backend';
const DB = 'petlanka_qaf6';

const sh = (cmd: string, input?: string) =>
  execSync(cmd, { cwd: root, input, stdio: ['pipe', 'pipe', 'pipe'] }).toString();
const psql = (db: string, statement: string) =>
  sh(
    `docker compose exec -T postgres_test psql -U postgres -d ${db} -At -v ON_ERROR_STOP=1`,
    statement,
  );
export const scratchSql = (statement: string) => psql(DB, statement);
export const texts = (ns: string, lang = 'en') =>
  JSON.parse(readFileSync(`${root}/apps/admin/src/i18n/locales/${lang}/${ns}.json`, 'utf8'));

/** A throwaway backend on an empty database of its own, so figures are exact and dev data untouched. */
export const startScratch = async () => {
  stopScratch();
  psql('postgres', `create database ${DB}`);
  sh(
    `docker run -d --name ${BOX} --network petlanka-local_default -p 127.0.0.1:${PORT}:3000 ` +
      `--env-file apps/backend/.env.example -e ADMIN_LOGIN_IP_LIMIT=1000 ` +
      `-e DATABASE_URL=postgresql://postgres:postgres@postgres_test:5432/${DB} ` +
      `-v "${root}/apps/backend/src:/app/apps/backend/src:ro" ` +
      `-v "${root}/apps/backend/prisma:/app/apps/backend/prisma:ro" -w /app/apps/backend petlanka-local-dev ` +
      `sh -c "pnpm db:generate && pnpm db:migrate:deploy && NODE_ENV=production pnpm db:seed && pnpm dev"`,
  );
  await expect
    .poll(
      () =>
        fetch(`${api}/client/health`).then(
          (r) => r.status,
          () => 0,
        ),
      { timeout: 120_000 },
    )
    .toBe(200);
};

export const stopScratch = () => {
  sh(`docker rm -f ${BOX} 2>/dev/null || true`);
  psql('postgres', `drop database if exists ${DB} with (force)`);
};

export const seed = () => scratchSql(readFileSync(`${__dirname}/f6-insights.seed.sql`, 'utf8'));

export const login = async (request: APIRequestContext, who = BOSS) => {
  const data = { email: who.email, password: who.password };
  const res = await request.post(`${api}/admin/auth/login`, { data });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
};
export const bearer = (s: { accessToken: string }) => ({
  headers: { Authorization: `Bearer ${s.accessToken}` },
});

export const staff = async (request: APIRequestContext, role: 'ADMIN' | 'MODERATOR') => {
  const email = `f6qa.${role.toLowerCase()}@test.lk`;
  const res = await request.post(`${api}/admin/users`, {
    ...bearer(await login(request)),
    data: { email, firstName: 'Qa', lastName: role === 'ADMIN' ? 'Manager' : 'Reviewer', role },
  });
  expect(res.status(), await res.text()).toBe(201);
  const { user, initialPassword } = await res.json();
  return { id: user.id as string, email, password: initialPassword as string };
};

export const clientToken = async (request: APIRequestContext, email: string) => {
  await request.post(`${api}/client/auth/otp/request`, { data: { email } });
  let code = '';
  await expect
    .poll(() => (code = sh(`docker logs ${BOX} 2>&1`).match(/\[OTP\] \S+: (\d{6})/)?.[1] ?? ''))
    .not.toBe('');
  return (await request.post(`${api}/client/auth/otp/verify`, { data: { email, code } })).json();
};

/** Sends the admin app's API calls to the scratch backend. */
export const toScratch = (context: BrowserContext) =>
  context.route(/localhost:3000\/api\//, (route) =>
    route.continue({ url: route.request().url().replace(':3000', `:${PORT}`) }),
  );

export const as = async (
  browser: Browser,
  request: APIRequestContext,
  who = BOSS,
  lang = 'en',
  size = { width: 1440, height: 900 },
) => {
  const session = await login(request, who);
  const { firstName, lastName, id, role } = session.admin;
  const ctx = await open(
    browser,
    adminUrl,
    {
      ...storage(session, { id, type: 'admin', role }, lang),
      adminDisplayName: `${firstName} ${lastName}`,
    },
    size,
  );
  await toScratch(ctx.context);
  return ctx;
};
