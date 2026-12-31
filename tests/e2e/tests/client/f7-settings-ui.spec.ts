import { expect, test } from '@playwright/test';
import { adminLogin } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as ui from './f3-apply.ui';
import { getSettings, keepSettings, putSettings } from './f7.helpers';
import { asAdmin, asClient, en, fits, paymentStep, snap } from './f7-ui.helpers';
import { cleanUp, ownSubmitBudget, staff } from '../admin/f5-assign.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');
test.describe.configure({ mode: 'serial', timeout: 180_000 });
ownSubmitBudget();
let restore: () => void;
test.beforeAll(() => {
  restore = keepSettings();
});
test.afterAll(async ({ request }) => {
  restore?.();
  await cleanUp(request);
});

test('super admin saves in the UI, others read only, client shows it', async ({
  browser,
  request,
}) => {
  const t = en('admin', 'settings');
  const { context, page, seen } = await asAdmin(browser, request);
  await page.goto('/settings');
  const name = page.getByLabel(t.general.organisationName);
  await expect(page.getByRole('button', { name: t.cancel })).toBeDisabled();
  await name.fill('   ');
  await page.getByLabel(t.general.supportEmail).fill('nope');
  await page.getByLabel(t.general.supportPhone).fill('12');
  const fee = page.getByLabel('Fee, 1 year, sterilised', { exact: true });
  await fee.fill('0');
  for (const box of await page.getByRole('checkbox').all()) await box.uncheck();
  await page.getByRole('button', { name: t.save }).click();
  for (const message of [
    t.general.orgNameRequired,
    t.general.emailInvalid,
    t.general.phoneInvalid,
    t.districts.required,
  ])
    await expect(page.getByText(message)).toBeVisible();
  await expect(page.getByText('Enter a whole number from 1 to 1,000,000')).toBeVisible();
  await snap(page, 'settings-validation', true);
  await page.getByRole('button', { name: t.cancel }).click();
  await name.fill('Qa Pet Licensing Council');
  await page.getByLabel(t.general.supportEmail).fill('help@example.test');
  await page.getByLabel(t.general.supportPhone).fill('+94 11 000 0000');
  await page.getByLabel(t.general.officeHours).fill('Mon-Fri 9-4');
  await page.getByRole('button', { name: t.save }).click();
  await expect(page.getByRole('status').filter({ hasText: /\S/ })).toHaveText(t.result.saved);
  await snap(page, 'settings-saved', true);
  await page.reload();
  await expect(name).toHaveValue('Qa Pet Licensing Council');
  expect(seen.filter((m) => !m.includes('400'))).toEqual([]);
  await context.close();

  for (const role of ['ADMIN', 'MODERATOR'] as const) {
    const who = await staff(request, role);
    const full = { ...who, admin: { id: who.id, role } };
    const view = await asAdmin(browser, request, { who: full });
    await view.page.goto('/settings');
    await expect(view.page.getByText(t.readOnly)).toBeVisible();
    await expect(view.page.getByLabel(t.general.organisationName)).toBeDisabled();
    await expect(view.page.getByRole('checkbox').first()).toBeDisabled();
    await expect(view.page.getByRole('button', { name: t.save })).toHaveCount(0);
    await snap(view.page, `settings-readonly-${role.toLowerCase()}`);
    await view.context.close();
  }

  const client = await asClient(browser, await h.newClient(request));
  await client.page.goto('/home');
  await expect(client.page.getByRole('link', { name: '+94 11 000 0000' })).toBeVisible();
  await expect(client.page.getByRole('link', { name: 'help@example.test' })).toBeVisible();
  await expect(client.page.getByText('Mon-Fri 9-4')).toBeVisible();
  await expect(client.page.getByText('Qa Pet Licensing Council').first()).toBeVisible();
  await snap(client.page, 'client-home-1440');
  await client.context.close();
});

test('the client sees the new fee before paying; 409 reload; closed district', async ({
  browser,
  request,
}) => {
  const boss = await adminLogin(request);
  const a = en('client', 'apply');
  const good = await getSettings(request, boss);
  const { context, page } = await asClient(browser, await h.newClient(request), 'en', 390);
  await paymentStep(page);
  await page.getByText(a.licence.ONE_YEAR, { exact: true }).first().click();
  await expect(page.getByText('Rs. 2,500').first()).toBeVisible();
  const fees = { ...good.fees, ONE_YEAR: { sterilised: 1600, unsterilised: 2900 } };
  expect((await putSettings(request, boss, { ...good, fees })).status()).toBe(200);
  await ui.pay(page, 'en');
  await expect(page.getByRole('alert')).toHaveText(a.errors.feeChanged);
  await expect(page.getByText('Rs. 2,900').first()).toBeVisible();
  await expect(page.getByText('Rs. 2,500')).toHaveCount(0);
  await snap(page, 'apply-fee-changed-409', true);
  // step 2 may have been rebuilt while the fees reloaded: is the chosen file still there?
  await ui.pay(page, 'en');
  await expect(page.getByRole('heading', { name: a.success.heading })).toBeVisible();
  await expect(page.getByText('Rs. 2,900')).toBeVisible();

  const second = await asClient(browser, await h.newClient(request), 'en', 390);
  await paymentStep(second.page);
  await second.page.getByText(a.licence.ONE_YEAR, { exact: true }).first().click();
  const districts = good.districts.filter((d) => d !== 'Colombo');
  expect((await putSettings(request, boss, { ...good, districts })).status()).toBe(200);
  await ui.pay(second.page, 'en');
  await expect(second.page.getByRole('heading', { name: a.closed.title })).toBeVisible();
  await snap(second.page, 'apply-district-closed');
  await second.page.goto('/apply');
  await expect(second.page.getByRole('heading', { name: a.closed.title })).toBeVisible();
  await fits(second.page, 'closed');
  await context.close();
  await second.context.close();
});
