import { expect, test } from '@playwright/test';
import { adminLogin, adminUrl, clientUrl } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { getSettings, keepSettings, putSettings } from './f7.helpers';
import { asAdmin, asClient, bell, fits, panel, paymentStep, snap } from './f7-ui.helpers';
import { ownSubmitBudget } from '../admin/f5-assign.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');
test.describe.configure({ mode: 'serial', timeout: 400_000 });
ownSubmitBudget();
let restore: () => void;
test.beforeAll(() => {
  restore = keepSettings();
});
test.afterAll(() => restore?.());

const LONG = 'Wickramasinghearachchige'.repeat(5);

test('320 to 1440 in en/si/ta with long names', async ({ browser, request }) => {
  const boss = await adminLogin(request);
  const owner = await h.newClient(request);
  await r.apply(request, owner, { name: LONG.slice(0, 50) });
  const asked = await r.apply(request, owner, { name: 'Qa Biscuit' });
  await r.ask(request, boss, asked.id);
  const done = await r.apply(request, owner, { name: 'Qa Simba' });
  expect((await r.act(request, boss, done.id, 'approve')).status()).toBe(200);
  const good = await getSettings(request, boss);
  const long = {
    ...good,
    organisationName: LONG.slice(0, 100),
    officeHours: LONG.slice(0, 100),
    supportEmail: `${'a'.repeat(60)}@${'b'.repeat(60)}.test`,
    supportPhone: '+94 11 000 000 00000',
    fees: {
      ONE_YEAR: { sterilised: 999999, unsterilised: 1000000 },
      THREE_YEAR: { sterilised: 999999, unsterilised: 1000000 },
    },
  };
  expect((await putSettings(request, boss, long)).status()).toBe(200);

  for (const lang of ['en', 'si', 'ta'])
    for (const width of [320, 390, 768, 1024, 1440]) {
      const tag = `${width}-${lang}`;
      const c = await asClient(browser, owner, lang, width);
      await c.page.goto(clientUrl + '/home');
      await expect(c.page.locator('main li').first()).toBeVisible();
      await expect(c.page.locator('main a[href^="mailto:"]')).toBeVisible();
      await fits(c.page, `home ${tag}`);
      await snap(c.page, `client-home-${tag}`, true);
      await bell(c.page).click();
      await expect(panel(c.page).locator('li').first()).toBeVisible();
      await fits(c.page, `client panel ${tag}`, true);
      await snap(c.page, `client-panel-${tag}`);
      await paymentStep(c.page, lang);
      await expect(c.page.getByText('1,000,000').first()).toBeVisible();
      await fits(c.page, `apply ${tag}`);
      await snap(c.page, `apply-fee-${tag}`, true);
      await c.context.close();

      const a = await asAdmin(browser, request, { lang, width });
      await a.page.goto(adminUrl + '/settings');
      await expect(a.page.getByRole('checkbox').first()).toBeVisible();
      await fits(a.page, `settings ${tag}`);
      await snap(a.page, `settings-${tag}`, true);
      await bell(a.page).click();
      await expect(panel(a.page).locator('li').first()).toBeVisible();
      await fits(a.page, `admin panel ${tag}`, true);
      await snap(a.page, `admin-panel-${tag}`);
      expect.soft([...c.seen, ...a.seen], `console ${tag}`).toEqual([]);
      await a.context.close();
    }
});
