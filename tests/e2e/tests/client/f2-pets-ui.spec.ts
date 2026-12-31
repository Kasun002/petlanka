import { test, expect, type Page } from '@playwright/test';
import {
  MOBILE,
  WEB,
  adminLogin,
  adminUrl,
  clientLogin,
  clientUrl,
  open,
  overflow,
  shot,
  storage,
  type Tokens,
} from './f2-pets.helpers';
import { newClient } from './f3-apply.helpers';

test.skip(!process.env['QA_F2'], 'needs the docker compose stack; set QA_F2=1');
test.describe.configure({ mode: 'serial', timeout: 180_000 });

let kasun: Tokens;
let nimal: Tokens;
let admin: Awaited<ReturnType<typeof adminLogin>>;
test.beforeAll(async ({ request }) => {
  kasun = await clientLogin(request, 'kasun');
  // made for this run, so the empty state is really empty
  nimal = await newClient(request);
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

test('client screens: en/si/ta at 390 and 1440, empty and not found', async ({ browser }) => {
  for (const lang of ['en', 'si', 'ta'])
    for (const [size, w] of [
      [MOBILE, 390],
      [WEB, 1440],
    ] as const) {
      for (const [who, tokens] of [
        ['kasun', kasun],
        ['nimal', nimal],
      ] as const) {
        const { context, page, seen } = await open(
          browser,
          clientUrl,
          storage(tokens, client, lang),
          size,
        );
        const screens: [string, string][] = [
          ['home', '/home'],
          ['pets', '/pets'],
        ];
        if (who === 'kasun')
          screens.push(
            ['detail', '/pets/seed-pet-00001'],
            ['expired', '/pets/seed-pet-00004'],
            ['pending', '/pets/seed-pet-00003'],
            ['other', '/pets/seed-pet-00005'],
          );
        for (const [name, path] of screens) {
          await visit(page, path);
          await fits(page, `${who} ${name} ${lang} ${w}`);
          await shot(page, `c-${who}-${name}-${lang}-${w}`);
          const text = await page.locator('body').innerText();
          if (name === 'other') expect(text).not.toContain('Tiger');
          if (who === 'nimal') expect(text).not.toMatch(/PL-TEST/);
        }
        console.log(who, lang, w, 'console errors:', JSON.stringify([...new Set(seen)]));
        await context.close();
      }
    }
});

test('client tabs', async ({ browser }) => {
  const { context, page } = await open(browser, clientUrl, storage(kasun, client, 'en'));
  await visit(page, '/pets');
  const names = async () =>
    (await page.locator('a[href^="/pets/"] p.font-bold').allInnerTexts()).join();
  // seeded pets come first; the account may have gained others since
  await expect.poll(names).toMatch(/^Simba,Rocky,Milo,Luna/);
  await page.getByRole('button', { name: 'Active', exact: true }).click();
  expect(await names()).toContain('Simba');
  expect(await names()).not.toContain('Rocky');
  await page.getByRole('button', { name: 'Expiring soon' }).click();
  expect(await names()).toContain('Rocky');
  expect(await names()).not.toContain('Simba');
  await context.close();
});

test('loading and error states', async ({ browser }) => {
  const cases = [
    [
      'c',
      clientUrl,
      storage(kasun, client, 'en'),
      MOBILE,
      [
        ['home', '/home'],
        ['pets', '/pets'],
        ['detail', '/pets/seed-pet-00001'],
      ],
    ],
    [
      'a',
      adminUrl,
      storage(admin, staff(), 'en'),
      WEB,
      [
        ['list', '/pets'],
        ['detail', '/pets/seed-pet-00001'],
      ],
    ],
  ] as const;
  for (const [app, url, items, size, screens] of cases)
    for (const [name, path] of screens) {
      const { context, page } = await open(browser, url, items, size);
      let release = () => {};
      const gate = new Promise<void>((r) => (release = r));
      const pets = /\/v1\/(client|admin)\/pets/;
      await page.route(pets, async (route) => {
        await gate;
        await route.fulfill({
          status: 500,
          headers: { 'access-control-allow-origin': '*' },
          body: '{}',
        });
      });
      await page.goto(path);
      await expect(page.getByRole('status').filter({ hasText: /\S/ }).first()).toHaveText(
        'Loading…',
      );
      await page.screenshot({ path: `../../qa-artifacts/f2-pets/${app}-${name}-loading.png` });
      release();
      await expect(page.getByRole('alert')).toContainText('Could not load');
      await shot(page, `${app}-${name}-error`);
      await page.unroute(pets);
      await page.route(pets, (route) => route.abort());
      await page.reload();
      await expect(page.getByRole('alert')).toContainText('Could not load');
      await context.close();
    }
});
