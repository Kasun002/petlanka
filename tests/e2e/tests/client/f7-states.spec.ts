import { expect, test, type Page } from '@playwright/test';
import { adminUrl, clientUrl } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { asAdmin, asClient, bell, en, panel, snap } from './f7-ui.helpers';
import { toStep2 } from './f3-apply.ui';
import { ownSubmitBudget } from '../admin/f5-assign.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');
test.describe.configure({ mode: 'serial', timeout: 120_000 });
ownSubmitBudget();

/** Holds the first answer, then fails, until `heal` is called. */
const broken = async (page: Page, url: RegExp) => {
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  let healthy = false;
  await page.route(url, async (route) => {
    if (healthy || route.request().method() === 'OPTIONS') return route.fallback();
    await held;
    return route.fulfill({
      status: 500,
      headers: { 'access-control-allow-origin': '*' },
      body: '{}',
    });
  });
  return { fail: () => release(), heal: () => (healthy = true) };
};

for (const app of ['client', 'admin'] as const)
  test(`${app} bell: loading, error, retry and empty`, async ({ browser, request }) => {
    const t = en(app, 'shell').notifications;
    const who = await h.newClient(request);
    const { context, page } =
      app === 'client' ? await asClient(browser, who) : await asAdmin(browser, request);
    const api = await broken(page, /\/notifications\?/);
    await page.goto(app === 'client' ? clientUrl + '/pets' : adminUrl + '/reports');
    await bell(page).click();
    await expect(panel(page).getByText(t.loading)).toBeVisible();
    await snap(page, `${app}-panel-loading`);
    api.fail();
    await expect(panel(page).getByRole('alert')).toHaveText(t.loadError);
    await snap(page, `${app}-panel-error`);
    api.heal();
    await panel(page).getByRole('button', { name: t.retry }).click();
    if (app === 'client') {
      await expect(panel(page).getByText(t.empty)).toBeVisible();
      await snap(page, 'client-panel-empty');
    } else {
      await expect(panel(page).locator('li').first()).toBeVisible();
      await page.route(/\/notifications\?/, (route) =>
        route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: { data: [], total: 0, unread: 0, page: 1, limit: 50 },
        }),
      );
      await page.reload();
      await bell(page).click();
      await expect(panel(page).getByText(t.empty)).toBeVisible();
      await snap(page, 'admin-panel-empty');
    }
    await context.close();
  });

test('settings page and apply fee: loading, error, retry', async ({ browser, request }) => {
  const t = en('admin', 'settings');
  const admin = await asAdmin(browser, request);
  const api = await broken(admin.page, /3000\/api\/v1\/admin\/settings/);
  await admin.page.goto('/settings');
  await expect(admin.page.getByRole('status').filter({ hasText: /\S/ })).toBeVisible();
  await expect(admin.page.getByRole('button', { name: t.save })).toHaveCount(0);
  api.fail();
  await expect(admin.page.getByText(t.loadError)).toBeVisible();
  await snap(admin.page, 'settings-error');
  api.heal();
  await admin.page.getByRole('button', { name: t.retry }).click();
  await expect(admin.page.getByRole('button', { name: t.save })).toBeVisible();
  await admin.context.close();

  const a = en('client', 'apply');
  const client = await asClient(browser, await h.newClient(request), 'en', 390);
  const down = await broken(client.page, /client\/settings/);
  await toStep2(client.page, 'en', h.chip());
  await expect(client.page.getByRole('status')).toBeVisible();
  await expect(client.page.getByRole('button', { name: a.summary.pay })).toHaveCount(0);
  await snap(client.page, 'apply-fee-loading');
  down.fail();
  await expect(client.page.getByText(a.fees.loadError)).toBeVisible();
  await snap(client.page, 'apply-fee-error');
  down.heal();
  await client.page.getByRole('button', { name: a.fees.retry }).click();
  await expect(client.page.getByRole('button', { name: a.summary.pay })).toBeVisible();
  await client.context.close();
});

test('keyboard: open, reach, activate and close the bell panel', async ({ browser, request }) => {
  const owner = await h.newClient(request);
  const app = await r.apply(request, owner);
  const t = en('client', 'shell').notifications;
  const { context, page, seen } = await asClient(browser, owner);
  await page.goto('/pets');
  await expect(bell(page)).toHaveAccessibleName(t.bellUnread_one.replace('{{count}}', '1'));
  await bell(page).focus();
  await page.keyboard.press('Enter');
  await expect(bell(page)).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(panel(page).getByRole('button', { name: t.markAllRead })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(panel(page).locator('li button')).toBeFocused();
  await snap(page, 'keyboard-focus');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(bell(page)).toBeFocused();
  await bell(page).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/applications/${app.id}$`));
  await expect(panel(page)).toHaveCount(0);
  await expect(bell(page)).toHaveAccessibleName(t.title);
  await page.reload();
  await expect(bell(page)).toHaveAccessibleName(t.title);
  expect(seen).toEqual([]);
  await context.close();
});
