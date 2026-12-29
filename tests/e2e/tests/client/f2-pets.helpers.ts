import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import type { AdminPet } from '../../../../packages/types/src/pet';

export const root = resolve(__dirname, '../../../..');
export const out = resolve(root, 'qa-artifacts/f2-pets');
export const api = 'http://localhost:3000/api/v1';
export const clientUrl = process.env['E2E_CLIENT_URL'] ?? 'http://localhost:5173';
export const adminUrl = process.env['E2E_ADMIN_URL'] ?? 'http://localhost:5174';
export const MOBILE = { width: 390, height: 844 };
export const WEB = { width: 1440, height: 900 };
// seeded test accounts (apps/backend/prisma/seed-pets.ts and .env.example)
export const OWNERS = ['kasun', 'amali', 'ruwan', 'nimal'] as const;
export const ADMIN = { email: 'admin@petlanka.lk', password: 'changeme123!' };

export type Tokens = { accessToken: string; refreshToken: string };
export const bearer = (t: Tokens) => ({ headers: { Authorization: `Bearer ${t.accessToken}` } });

export const clientLogin = async (request: APIRequestContext, name: string): Promise<Tokens> => {
  const email = `${name}.test@example.com`;
  const asked = await request.post(`${api}/client/auth/otp/request`, { data: { email } });
  expect(asked.ok(), `otp request ${asked.status()}`).toBeTruthy();
  let code = '';
  await expect
    .poll(() => {
      const logs = execSync('docker compose logs backend --since 30s', { cwd: root }).toString();
      const found = [
        ...logs.matchAll(new RegExp(`\\[OTP\\] ${email.replace(/\./g, '\\.')}: (\\d{6})`, 'g')),
      ];
      return (code = found.pop()?.[1] ?? '');
    })
    .toMatch(/^\d{6}$/);
  const res = await request.post(`${api}/client/auth/otp/verify`, { data: { email, code } });
  expect(res.ok(), `otp verify ${res.status()}`).toBeTruthy();
  return (await res.json()) as Tokens;
};

export const adminLogin = async (request: APIRequestContext, data = ADMIN) => {
  const res = await request.post(`${api}/admin/auth/login`, { data });
  expect(res.ok(), `admin login ${res.status()}`).toBeTruthy();
  return (await res.json()) as Tokens & { admin: { id: string; role: string } };
};

export const storage = (t: Tokens, user: object, lang: string) => ({
  accessToken: t.accessToken,
  refreshToken: t.refreshToken,
  user: JSON.stringify(user),
  petlanka_lang: lang,
});

/** A context signed in as the given session; storage is written once, so rotation survives reloads. */
export const open = async (
  browser: Browser,
  url: string,
  items: Record<string, string>,
  size = WEB,
) => {
  const context = await browser.newContext({ viewport: size, baseURL: url });
  await context.addInitScript((entries) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
  }, items);
  const page = await context.newPage();
  const seen: string[] = [];
  page.on('console', (m) => m.type() === 'error' && seen.push(`console: ${m.text()}`));
  page.on('pageerror', (e) => seen.push(`pageerror: ${e.message}`));
  return { context, page, seen };
};

export const shot = async (page: Page, name: string): Promise<void> => {
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
};

export const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

export const sql = (statement: string) =>
  execSync(
    'docker compose exec -T postgres psql -U postgres -d petlanka_dev -v ON_ERROR_STOP=1 -At',
    {
      cwd: root,
      input: statement,
    },
  ).toString();

/** Every registry row matching the query, so specs never assume how big the database is. */
export const adminPets = async (request: APIRequestContext, t: Tokens, query = '') => {
  const all: AdminPet[] = [];
  for (let page = 1; ; page += 1) {
    const res = await request.get(`${api}/admin/pets?limit=50&page=${page}${query}`, bearer(t));
    expect(res.status(), query).toBe(200);
    const body = (await res.json()) as { data: AdminPet[]; total: number };
    all.push(...body.data);
    if (!body.data.length || all.length >= body.total) return all;
  }
};
