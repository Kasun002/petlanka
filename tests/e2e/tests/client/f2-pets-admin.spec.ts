import { test, expect, type Page } from '@playwright/test';
import {
  MOBILE,
  WEB,
  adminLogin,
  adminUrl,
  clientLogin,
  open,
  overflow,
  shot,
  storage,
  type Tokens,
} from './f2-pets.helpers';

test.skip(!process.env['QA_F2'], 'needs the docker compose stack; set QA_F2=1');
test.describe.configure({ mode: 'serial', timeout: 180_000 });

let kasun: Tokens;
let nimal: Tokens;
let admin: Awaited<ReturnType<typeof adminLogin>>;
test.beforeAll(async ({ request }) => {
  kasun = await clientLogin(request, 'kasun');
  nimal = await clientLogin(request, 'nimal');
  admin = await adminLogin(request);
});
const client = { id: '', type: 'client' };
const staff = () => ({ ...admin.admin, type: 'admin' });
const visit = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
};
const fits = async (page: Page, label: string) =>
  expect.soft(await overflow(page), `horizontal overflow: ${label}`).toBeLessThanOrEqual(0);

test('admin screens: en/si/ta at 1440, plus 390', async ({ browser }) => {
  for (const lang of ['en', 'si', 'ta'])
    for (const [size, w] of [
      [WEB, 1440],
      [MOBILE, 390],
    ] as const) {
      const { context, page, seen } = await open(
        browser,
        adminUrl,
        storage(admin, staff(), lang),
        size,
      );
      for (const [name, path] of [
        ['list', '/pets'],
        ['detail', '/pets/seed-pet-00001'],
        ['detail-pending', '/pets/seed-pet-00003'],
        ['notfound', '/pets/nope'],
      ] as const) {
        await visit(page, path);
        await fits(page, `admin ${name} ${lang} ${w}`);
        await shot(page, `a-${name}-${lang}-${w}`);
      }
      await visit(page, '/pets');
      await page.locator('input[aria-label]').last().fill('zzzz');
      await expect(page.locator('tbody tr')).toHaveCount(0);
      await shot(page, `a-empty-${lang}-${w}`);
      console.log('admin', lang, w, 'console errors:', JSON.stringify([...new Set(seen)]));
      await context.close();
    }
});

test('admin search, filters, pagination in the UI', async ({ browser }) => {
  const { context, page } = await open(browser, adminUrl, storage(admin, staff(), 'en'));
  await visit(page, '/pets');
  const rows = page.locator('tbody tr');
  const select = (label: string) => page.getByRole('combobox', { name: label });
  const search = page.getByRole('textbox', { name: /Search by pet, owner or licence/ });
  await expect(rows).toHaveCount(10);
  await expect(page.getByText('1–10 of 12')).toBeVisible();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await expect(rows).toHaveCount(2);
  await expect(page.getByText('11–12 of 12')).toBeVisible();
  await shot(page, 'a-page2');
  await search.pressSequentially('Silva', { delay: 30 });
  await expect(rows).toHaveCount(4);
  await select('Species').selectOption('Dog');
  await expect(rows).toHaveCount(2);
  await select('Status').selectOption('ACTIVE');
  await select('District').selectOption('Kandy');
  await expect(rows).toHaveCount(2);
  await shot(page, 'a-filtered');
  await search.fill('   ');
  await select('District').selectOption('Galle');
  await expect(page.getByText('No pets found.')).toBeVisible();
  await search.fill('');
  await search.pressSequentially('a'.repeat(105));
  await expect(search).toHaveValue('a'.repeat(100));
  await expect(page.getByText('No pets found.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await search.fill('%');
  await select('District').selectOption('');
  await select('Status').selectOption('');
  await select('Species').selectOption('');
  await expect(page.getByText('No pets found.')).toBeVisible();
  await context.close();
});

test('admin session: refresh, unreachable refresh, rejected refresh', async ({
  browser,
  request,
}) => {
  const session = await adminLogin(request);
  const { context, page } = await open(browser, adminUrl, storage(session, staff(), 'en'));
  await visit(page, '/pets');
  const stored = (key: string) => page.evaluate((k) => localStorage.getItem(k), key);
  const expire = () => page.evaluate(() => localStorage.setItem('accessToken', 'expired'));
  await expire();
  await page.reload();
  await expect(page.locator('tbody tr')).toHaveCount(10);
  expect(await stored('refreshToken')).not.toBe(session.refreshToken);
  await expire();
  await visit(page, '/pets/seed-pet-00001');
  await expect(page.getByRole('heading', { name: 'Simba' })).toBeVisible();
  await expire();
  await page.route('**/admin/auth/refresh', (r) => r.abort());
  await visit(page, '/pets');
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await stored('refreshToken')).toBeTruthy();
  await page.unroute('**/admin/auth/refresh');
  await page.evaluate(() => localStorage.setItem('refreshToken', 'revoked'));
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  expect(await stored('accessToken')).toBeNull();
  await context.close();
});
