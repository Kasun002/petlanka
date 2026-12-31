import { expect, test, type Page } from '@playwright/test';
import { adminLogin, adminUrl, clientUrl } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { getSettings, keepSettings, putSettings } from './f7.helpers';
import { asAdmin, asClient, bell, en, fits, panel, snap } from './f7-ui.helpers';
import { ownSubmitBudget } from '../admin/f5-assign.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');
test.describe.configure({ mode: 'serial', timeout: 240_000 });
ownSubmitBudget();
let restore: () => void;
test.beforeAll(() => {
  restore = keepSettings();
});
test.afterAll(() => restore?.());

const NAMES = {
  '28': 'PetLanka Licensing Authority',
  '67': 'Colombo Municipal Council Pet Licensing and Animal Welfare Division',
  '100': 'W'.repeat(100),
};

test('header: saved names of 28, 67 and 100 characters stay inside it', async ({
  browser,
  request,
}) => {
  const boss = await adminLogin(request);
  const good = await getSettings(request, boss);
  const owner = await h.newClient(request);
  for (const [size, organisationName] of Object.entries(NAMES)) {
    const saved = await putSettings(request, boss, { ...good, organisationName });
    expect(saved.status()).toBe(200);
    for (const lang of ['en', 'si', 'ta'])
      for (const width of [1024, 1280, 1440]) {
        const { context, page } = await asClient(browser, owner, lang, width);
        await page.goto(clientUrl + '/home');
        const brand = page.locator('header').getByText(organisationName, { exact: true });
        const box = (await brand.boundingBox())!;
        const header = (await page
          .locator('header')
          .filter({ has: page.getByText(organisationName) })
          .boundingBox())!;
        const tag = `${size} ${width} ${lang}`;
        expect.soft(box.y, `top ${tag}`).toBeGreaterThanOrEqual(header.y);
        expect
          .soft(box.y + box.height, `bottom ${tag}`)
          .toBeLessThanOrEqual(header.y + header.height);
        expect.soft(box.height, `two lines ${tag}`).toBeLessThanOrEqual(40);
        await fits(page, `header ${tag}`);
        if (lang === 'en' || size === '100')
          await page.screenshot({
            path: `../../qa-artifacts/f7-notifications-settings/header-${size}-${width}-${lang}.png`,
            clip: { x: 0, y: 0, width, height: 180 },
          });
        await context.close();
      }
  }
});

const escapes = async (page: Page, markAll: string) => {
  const open = async () => {
    await bell(page).focus();
    await page.keyboard.press('Enter');
    await expect(panel(page).locator('li button').first()).toBeVisible();
  };
  const closed = async () => {
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
  };
  await open(); // focus still on the bell
  await closed();
  await expect(bell(page)).toBeFocused();
  await open();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await closed();
  await expect(bell(page)).toBeFocused();
  await open(); // the mark-all button disappears under the focus
  await panel(page).getByRole('button', { name: markAll }).press('Enter');
  await expect(panel(page).getByRole('button', { name: markAll })).toHaveCount(0);
  await closed();
  await expect(bell(page)).toBeFocused();
  await open(); // focus moved elsewhere: Escape must not pull it back
  const other = page.locator('main').locator('button, input, a').first();
  await other.focus();
  await closed();
  await expect(other).toBeFocused();
};

test('Escape returns focus to the bell, client and admin', async ({ browser, request }) => {
  const owner = await h.newClient(request);
  await r.apply(request, owner);
  for (const width of [390, 1440]) {
    const c = await asClient(browser, owner, 'en', width);
    await r.apply(request, owner);
    await c.page.goto(clientUrl + '/pets');
    await escapes(c.page, en('client', 'shell').notifications.markAllRead);
    expect(c.seen).toEqual([]);
    await c.context.close();
    await r.apply(request, owner);
    const a = await asAdmin(browser, request, { width });
    await a.page.goto(adminUrl + '/pets');
    await escapes(a.page, en('admin', 'shell').notifications.markAllRead);
    expect(a.seen).toEqual([]);
    await a.context.close();
  }
});

test('support phone needs digits; the form and the server agree on email', async ({
  browser,
  request,
}) => {
  const boss = await adminLogin(request);
  const good = await getSettings(request, boss);
  const put = async (change: object) =>
    (await putSettings(request, boss, { ...good, ...change })).status();
  for (const supportPhone of ['-------', '()()()()', '+ + + + + 1', '123456', '1'.repeat(21)])
    expect.soft(await put({ supportPhone }), supportPhone).toBe(400);
  for (const supportPhone of ['', '1234567', '+94 11 000 0000', '(011) 234-5678'])
    expect.soft(await put({ supportPhone }), supportPhone).toBe(200);
  const badEmails = [
    'a@b.c',
    'x@localhost',
    'a b@c.lk',
    'a..b@c.lk',
    'a@-b.lk',
    '@b.lk',
    'a@b.lk.',
  ];
  for (const supportEmail of badEmails)
    expect.soft(await put({ supportEmail }), supportEmail).toBe(400);
  for (const supportEmail of ['', 'a@b.co', "o'neil+x@sub.example.lk"])
    expect.soft(await put({ supportEmail }), supportEmail).toBe(200);
  expect(await put({})).toBe(200);

  const t = en('admin', 'settings');
  const { context, page } = await asAdmin(browser, request);
  await page.goto('/settings');
  const sent: string[] = [];
  page.on('request', (q) => q.method() === 'PUT' && sent.push(q.url()));
  await page.getByLabel(t.general.supportPhone).fill('-------');
  await page.getByLabel(t.general.supportEmail).fill('a@b.c');
  await page.getByRole('button', { name: t.save }).click();
  await expect(page.getByText(t.general.emailInvalid)).toBeVisible();
  await expect(page.getByText(t.general.phoneInvalid)).toBeVisible();
  await expect(page.getByLabel(t.general.supportEmail)).toHaveAttribute('aria-invalid', 'true');
  expect(sent).toEqual([]);
  await snap(page, 'settings-email-phone-refused');
  await context.close();
});
