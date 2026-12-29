import { test, expect } from '@playwright/test';
import {
  MOBILE,
  OWNERS,
  WEB,
  adminLogin,
  adminPets,
  adminUrl,
  clientLogin,
  clientUrl,
  open,
  overflow,
  shot,
  storage,
} from './f2-pets.helpers';

test.skip(!process.env['QA_F2'], 'needs the docker compose stack; set QA_F2=1');
test.describe.configure({ mode: 'serial', timeout: 90_000 });

const names = /Milo|Rocky|Simba|Luna|Tiger|Bella|Buddy|Coco|Kitty|Daisy|Pearl/;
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
    await page.getByRole('banner').getByRole('button').last().click();
    await shot(page, `a-notifications-${lang}`);
    const panel = page.locator('div.shadow-xl:visible');
    await expect(panel).toHaveCount(1);
    expect(await panel.innerText()).not.toMatch(/Fernando|Weerasinghe|PET-010/);
    await context.close();
  }
});

test('client: notifications name no pets, are translated, open /pets; dates localised', async ({
  browser,
  request,
}) => {
  for (const who of OWNERS) {
    const tokens = await clientLogin(request, who);
    for (const lang of ['en', 'si', 'ta'] as const)
      for (const [size, w] of [
        [MOBILE, 390],
        [WEB, 1440],
      ] as const) {
        const items = storage(tokens, { id: '', type: 'client' }, lang);
        const { context, page, seen } = await open(browser, clientUrl, items, size);
        await page.goto('/home');
        await page.waitForLoadState('networkidle');
        const list = page.locator('main h2').last().locator('..');
        expect(await list.innerText(), `${who} ${lang}`).not.toMatch(names);
        expect(await list.innerText()).not.toContain('shell:');
        await page.locator('header button:visible').last().click();
        const panel = page.locator('div.divide-y:visible').locator('..');
        const text = await panel.innerText();
        expect(text).not.toMatch(names);
        expect(text).not.toContain('shell:');
        if (lang !== 'en') expect(text).not.toMatch(/application|licence|ago|Welcome to/);
        expect(await overflow(page)).toBeLessThanOrEqual(0);
        if (who === 'nimal') await shot(page, `c-nimal-notifications-${lang}-${w}`);
        await expect(panel.locator('div.divide-y > button')).toHaveCount(5);
        await panel.locator('div.divide-y > button').nth(1).click();
        await expect(page).toHaveURL(/\/pets$/);
        if (who === 'kasun') {
          await page.goto('/pets/seed-pet-00002');
          await expect(page.getByRole('heading', { name: 'Rocky' })).toBeVisible();
          const value = await page.locator('dd').nth(5).innerText();
          expect(value).toMatch(month[lang]);
          if (w === 390) console.log('client', lang, 'expiry', value);
        }
        expect(seen).toEqual([]);
        await context.close();
      }
  }
});

test('client: clicking a notification opens its page', async ({ browser, request }) => {
  const tokens = await clientLogin(request, 'nimal');
  const items = storage(tokens, { id: '', type: 'client' }, 'en');
  const { context, page } = await open(browser, clientUrl, items);
  await page.goto('/home');
  await page.locator('header button:visible').last().click();
  await page.locator('div.divide-y:visible > button').nth(1).click();
  await expect(page).toHaveURL(/\/pets$/);
  await context.close();
});
