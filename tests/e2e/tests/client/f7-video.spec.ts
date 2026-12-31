import { expect, test } from '@playwright/test';
import { adminLogin, adminUrl, clientUrl, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { keepSettings, out } from './f7.helpers';
import { bell, en, panel, paymentStep } from './f7-ui.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');
test.use({
  viewport: { width: 1280, height: 800 },
  video: { mode: 'on', size: { width: 1280, height: 800 } },
});
let restore: () => void;
test.beforeAll(() => {
  restore = keepSettings();
});
test.afterAll(() => restore?.());

test('notifications and settings, recorded', async ({ page, request }) => {
  test.setTimeout(120_000);
  const boss = await adminLogin(request);
  const owner = await h.newClient(request);
  const app = await r.apply(request, owner, { name: 'Qa Biscuit' });
  await r.ask(request, boss, app.id);
  const sessions = {
    '5173': storage(owner, { id: '', type: 'client' }, 'en'),
    '5174': storage(boss, { ...boss.admin, type: 'admin' }, 'en'),
  };
  await page.addInitScript((all) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const mine = all[location.port as keyof typeof all] ?? {};
    for (const [k, v] of Object.entries(mine)) localStorage.setItem(k, v);
  }, sessions);
  const pause = (ms = 1800) => page.waitForTimeout(ms);

  await page.goto(clientUrl + '/home');
  await expect(page.locator('main li').first()).toBeVisible();
  await pause(2500);
  await bell(page).click();
  await pause(2500);
  await panel(page).locator('li button').first().click();
  await expect(page).toHaveURL(new RegExp(`/applications/${app.id}$`));
  await pause(2500);

  const t = en('admin', 'settings');
  await page.goto(adminUrl + '/settings');
  await expect(page.getByRole('button', { name: t.save })).toBeVisible();
  await bell(page).click();
  await pause(2500);
  await page.keyboard.press('Escape');
  const fee = page.getByLabel('Fee, 1 year, not sterilised', { exact: true });
  await fee.scrollIntoViewIfNeeded();
  await fee.fill('2800');
  await pause();
  await page.getByRole('button', { name: t.save }).click();
  await expect(page.getByRole('status').filter({ hasText: /\S/ })).toHaveText(t.result.saved);
  await pause(2500);

  const a = en('client', 'apply');
  await page.goto(clientUrl + '/home');
  await paymentStep(page);
  await page.getByText(a.licence.ONE_YEAR, { exact: true }).first().click();
  await expect(page.getByText('Rs. 2,800').first()).toBeVisible();
  await pause(3000);
  await page.screenshot({ path: `${out}/video-end.png` });
  const video = page.video()!;
  await page.close();
  await video.saveAs(`${out}/video.webm`);
});
