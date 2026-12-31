import { test, expect } from '@playwright/test';
import {
  MOBILE,
  adminLogin,
  adminPets,
  adminUrl,
  clientLogin,
  clientUrl,
  open,
  overflow,
  storage,
} from './f2-pets.helpers';

test.skip(!process.env['QA_F2'], 'needs the docker compose stack; set QA_F2=1');
test.describe.configure({ mode: 'serial', timeout: 90_000 });

const month = { en: /[A-Z][a-z]{2}/, si: /[\u0D80-\u0DFF]/, ta: /[\u0B80-\u0BFF]/ };
const range = {
  en: (total: number) => `1–10 of ${total}`,
  si: (total: number) => `${total} න් 1–10`,
  ta: (total: number) => `${total} இல் 1–10`,
};

test('admin: registry name, pagination and dates in en/si/ta', async ({ browser, request }) => {
  const admin = await adminLogin(request);
  const total = (await adminPets(request, admin)).length;
  for (const lang of ['en', 'si', 'ta'] as const) {
    const items = storage(admin, { ...admin.admin, type: 'admin' }, lang);
    const { context, page } = await open(browser, adminUrl, items);
    await page.goto('/pets');
    await expect(page.locator('tbody tr')).toHaveCount(10);
    await expect(page.getByText(range[lang](total))).toBeVisible();
    const heading = await page.locator('main h2').innerText();
    await expect(page.getByRole('banner')).toContainText(heading);
    await expect(page.locator('aside')).toContainText(heading);
    // a seeded licensed pet, wherever newer applications have pushed it
    await page.locator('input[aria-label]').last().fill('PL-TEST-00001');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    const expiry = await page.locator('tbody tr td').nth(5).innerText();
    expect(expiry).toMatch(month[lang]);
    console.log('admin', lang, heading, '|', expiry);
    await context.close();
  }
});

test('client: expiry date is localised', async ({ browser, request }) => {
  const tokens = await clientLogin(request, 'kasun');
  for (const lang of ['en', 'si', 'ta'] as const) {
    const items = storage(tokens, { id: '', type: 'client' }, lang);
    const { context, page, seen } = await open(browser, clientUrl, items, MOBILE);
    await page.goto('/pets/seed-pet-00002');
    await expect(page.getByRole('heading', { name: 'Rocky' })).toBeVisible();
    const value = await page.locator('dd').nth(5).innerText();
    expect(value).toMatch(month[lang]);
    console.log('client', lang, 'expiry', value);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(seen).toEqual([]);
    await context.close();
  }
});
