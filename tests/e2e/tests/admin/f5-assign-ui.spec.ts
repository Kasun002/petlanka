import { test, expect } from '@playwright/test';
import * as f from './f5-assign.helpers';
import * as u from './f5-assign-ui.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
f.ownSubmitBudget();
test.describe.configure({ mode: 'serial' });
test.afterAll(async ({ request }) => f.cleanUp(request));

const en = u.texts('users');
const as = u.texts('assign');

test('users screen: add, errors, edit, deactivate, reactivate', async ({ browser, request }) => {
  const email = `f5qa.${f.run}.ui@test.lk`;
  const { page, seen, context } = await u.as(browser, request, u.BOSS);
  await page.goto('/users');
  const dialog = page.getByRole('dialog');
  const own = page.locator('tbody tr', { hasText: 'admin@petlanka.lk' });
  await expect(own.getByRole('button', { name: en.actions.deactivate })).toHaveCount(0);
  await own.getByRole('button', { name: en.actions.edit }).click();
  await expect(dialog.getByLabel(en.form.role)).toBeDisabled();
  await expect(dialog.getByText(en.form.ownRole)).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: en.addUser }).click();
  await dialog.getByRole('button', { name: en.form.save }).click();
  await u.shot(page, 'users-add-errors');
  await dialog.getByLabel(en.form.firstName).fill('Qa');
  await dialog.getByLabel(en.form.lastName).fill(`Ui ${f.run}`);
  await dialog.getByLabel(en.form.email).fill('ADMIN@petlanka.lk');
  await dialog.getByLabel(en.form.role).selectOption('MODERATOR');
  await dialog.getByRole('button', { name: en.form.save }).click();
  await expect(dialog.getByText(en.errors.emailUsed)).toBeVisible();
  await dialog.getByLabel(en.form.email).fill(email);
  await dialog.getByRole('button', { name: en.form.save }).click();
  await expect(dialog.getByText(en.password.title)).toBeVisible();
  const password = (await dialog.locator('code').textContent())!;
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  await expect(dialog, 'closes only by its button').toBeVisible();
  await u.shot(page, 'users-initial-password');
  await dialog.getByRole('button', { name: en.password.done }).click();
  await expect(page.getByText(password)).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  expect(stored).not.toContain(password);
  expect((await f.login(request, email, password)).status()).toBe(201);

  // the new account signs in through the real form
  const fresh = await browser.newContext({ baseURL: u.adminUrl });
  const login = await fresh.newPage();
  await login.goto('/login');
  await login.getByPlaceholder('Work email').fill(email);
  await login.getByPlaceholder('Password').fill(password);
  await login.getByRole('button', { name: 'Sign in' }).click();
  await expect(login).toHaveURL(`${u.adminUrl}/`);
  await fresh.close();

  await page.getByPlaceholder(en.filters.searchPlaceholder).fill(email);
  const row = page.locator('tbody tr');
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: en.actions.edit }).click();
  await expect(dialog.getByLabel(en.form.email)).toBeDisabled();
  await dialog.getByLabel(en.form.district).selectOption('Kandy');
  await dialog.getByRole('button', { name: en.form.save }).click();
  await expect(row).toContainText('Kandy');
  await row.getByRole('button', { name: en.actions.deactivate }).click();
  await u.shot(page, 'users-deactivate');
  await dialog.getByRole('button', { name: en.actions.deactivate }).click();
  await expect(row.getByRole('button', { name: en.actions.reactivate })).toBeVisible();
  expect((await f.login(request, email, password)).status()).toBe(401);
  await row.getByRole('button', { name: en.actions.reactivate }).click();
  await expect(row.getByRole('button', { name: en.actions.deactivate })).toBeVisible();
  expect((await f.login(request, email, password)).status()).toBe(201);
  await row.getByRole('button', { name: en.actions.deactivate }).click();
  await dialog.getByRole('button', { name: en.actions.deactivate }).click();
  expect(seen.filter((s) => !/409|status of 409/.test(s))).toEqual([]);
  await context.close();
});

test('roles in the UI, stale assignment, forced sign-out', async ({ browser, request }) => {
  test.setTimeout(90_000);
  const sa = await f.seed(request);
  const manager = await f.staff(request, 'ADMIN');
  const reviewer = await f.staff(request, 'MODERATOR');
  const { list } = await f.applications(request, 2);
  const [first, second] = list as [(typeof list)[0], (typeof list)[0]];

  const m = await u.as(browser, request, manager);
  await m.page.goto('/users');
  await expect(m.page).toHaveURL(`${u.adminUrl}/`);
  await expect(m.page.locator('nav, aside').getByRole('link', { name: /Users/ })).toHaveCount(0);
  await m.page.goto('/assign');
  const row = m.page
    .locator('li', { hasText: first.number })
    .or(
      m.page
        .locator('li')
        .filter({ has: m.page.getByLabel(as.select.replace('{{number}}', first.number)) }),
    );
  await expect(row.first()).toBeVisible();
  await row.first().getByRole('button').click();
  // someone else takes it while the dialog is open
  await f.assign(request, sa, [[first.id, reviewer.id, null]]);
  const dialog = m.page.getByRole('dialog');
  await dialog.getByLabel(as.modal.selectReviewer).selectOption(manager.id);
  await dialog.getByRole('button', { name: as.modal.confirm }).click();
  await expect(m.page.getByText(as.errors.conflict)).toBeVisible();
  expect(f.assigneeOf(first.id)).toBe(reviewer.id);
  await u.shot(m.page, 'assign-conflict');

  const r = await u.as(browser, request, reviewer);
  await r.page.goto('/assign');
  await expect(r.page).toHaveURL(`${u.adminUrl}/`);
  await r.page.goto('/users');
  await expect(r.page).toHaveURL(`${u.adminUrl}/`);
  await expect(r.page.getByRole('link', { name: /Assign Requests|Users/ })).toHaveCount(0);
  await r.page.goto('/applications');
  await expect(r.page.locator('tbody tr')).toHaveCount(1);
  await expect(r.page.locator('tbody')).toContainText(first.number);
  await u.shot(r.page, 'reviewer-list');
  await r.page.goto(`/applications/${second.id}`);
  await expect(r.page.getByText(u.texts('apps').notFound)).toBeVisible();
  await u.shot(r.page, 'reviewer-not-found');
  await r.page.goto(`/applications/${first.id}`);
  await expect(r.page.getByText(first.number).first()).toBeVisible();

  await request.post(`${f.users}/${reviewer.id}/deactivate`, f.bearer(sa));
  await r.page.getByRole('link', { name: 'Pet Registry' }).first().click();
  await expect(r.page).toHaveURL(/\/login$/);
  expect(await r.page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
  await u.shot(r.page, 'forced-sign-out');
  await r.page.goBack();
  await expect(r.page).toHaveURL(/\/login$/);
  console.log('manager problems', m.seen, 'reviewer problems', r.seen);
  await m.context.close();
  await r.context.close();
});
