import { test, expect, type Locator, type Page } from '@playwright/test';
import * as f from './f5-assign.helpers';
import * as u from './f5-assign-ui.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
f.ownSubmitBudget();
test.afterAll(async ({ request }) => f.cleanUp(request));

const inside = (page: Page) =>
  page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'));

/** Tab and Shift+Tab never leave; every button is on screen. */
const trapped = async (page: Page, what: string) => {
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 9; i += 1) {
      await page.keyboard.press(key);
      expect(await inside(page), `${what} ${key} ${i}`).toBe(true);
    }
  }
  for (const button of await page.getByRole('dialog').getByRole('button').all()) {
    await expect(button, what).toBeInViewport();
  }
};

/** Opened from the keyboard: focus moves in, stays, and Escape returns it to the opener. */
const dialog = async (
  page: Page,
  opener: Locator,
  first: (d: Locator) => Locator,
  what: string,
) => {
  await opener.focus();
  await page.keyboard.press('Enter');
  const d = page.getByRole('dialog');
  await expect(first(d), `${what}: initial focus`).toBeFocused();
  await trapped(page, what);
  await page.keyboard.press('Escape');
  await expect(d, what).toHaveCount(0);
  await expect(opener, `${what}: focus restored`).toBeFocused();
};

test('every admin dialog handles the keyboard, on phone and desktop', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const boss = await f.staff(request, 'SUPER_ADMIN');
  const other = await f.staff(request, 'MODERATOR');
  const { list } = await f.applications(request, 2);
  for (const [lang, width] of [
    ['en', 390],
    ['si', 1440],
    ['ta', 390],
  ] as const) {
    const t = u.texts('users', lang);
    const a = u.texts('assign', lang);
    const p = u.texts('apps', lang);
    const size = { width, height: width === 390 ? 740 : 900 };
    const { page, context } = await u.as(browser, request, boss, lang, size);
    await page.goto('/users');
    await page.getByPlaceholder(t.filters.searchPlaceholder).fill(other.email);
    const row = page.locator('tbody tr');
    await expect(row).toHaveCount(1);
    const button = (name: string) => row.getByRole('button', { name, exact: true });
    await dialog(
      page,
      page.getByRole('button', { name: t.addUser }),
      (d) => d.getByLabel(t.form.firstName),
      `${lang} add user`,
    );
    await dialog(
      page,
      button(t.actions.edit),
      (d) => d.getByLabel(t.form.firstName),
      `${lang} edit`,
    );
    await dialog(
      page,
      button(t.actions.deactivate),
      (d) => d.getByRole('button', { name: t.form.cancel }),
      `${lang} deactivate`,
    );
    // Enter straight after opening cancels, it does not deactivate
    await button(t.actions.deactivate).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button(t.actions.deactivate)).toBeVisible();

    await page.goto('/assign');
    const assignButton = page.getByRole('button', {
      name: a.assignLabel.replace('{{number}}', list[0]!.number),
    });
    await dialog(page, assignButton, (d) => d.locator('select'), `${lang} assign`);

    await page.goto(`/applications/${list[0]!.id}`);
    await dialog(
      page,
      page.getByRole('button', { name: p.decision.approve }),
      (d) => d.getByRole('button', { name: p.cancel }),
      `${lang} approve`,
    );
    await dialog(
      page,
      page.getByRole('button', { name: p.decision.reject }),
      (d) => d.locator('textarea'),
      `${lang} reject`,
    );
    await context.close();
  }
});

test('one-time password dialog, then approve and reject by keyboard', async ({
  browser,
  request,
}) => {
  const boss = await f.staff(request, 'SUPER_ADMIN');
  const { list } = await f.applications(request, 2);
  const t = u.texts('users');
  const p = u.texts('apps');
  const { page, context } = await u.as(browser, request, boss);
  const d = page.getByRole('dialog');
  await page.goto('/users');
  await page.getByRole('button', { name: t.addUser }).click();
  await d.getByLabel(t.form.firstName).fill('Qa');
  await d.getByLabel(t.form.lastName).fill('Keyboard');
  await d.getByLabel(t.form.email).fill(`f5qa.${f.run}.keys@test.lk`);
  await d.getByLabel(t.form.role).selectOption('MODERATOR');
  await page.keyboard.press('Enter');
  await expect(d, 'the password dialog has focus').toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(d.getByText(t.password.title)).toBeVisible();
  await trapped(page, 'password');
  await d.getByRole('button', { name: t.password.done }).press('Enter');
  await expect(d).toHaveCount(0);
  await page.getByPlaceholder(t.filters.searchPlaceholder).fill(`f5qa.${f.run}.keys`);
  await page.locator('tbody').getByRole('button', { name: t.actions.deactivate }).click();
  await d.getByRole('button', { name: t.actions.deactivate }).press('Enter');
  await expect(d).toHaveCount(0);

  const [ok, no] = list.map((a) => a.id) as [string, string];
  await page.goto(`/applications/${ok}`);
  await page.getByRole('button', { name: p.decision.approve }).click();
  await page.keyboard.press('Enter');
  await expect(d, 'Enter on Cancel does not approve').toHaveCount(0);
  expect((await f.r.read(request, boss, ok)).status).toBe('PENDING');
  await page.getByRole('button', { name: p.decision.approve }).click();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/PL-LIC-/)).toBeVisible();

  await page.goto(`/applications/${no}`);
  await page.getByRole('button', { name: p.decision.reject }).click();
  await d.getByRole('button', { name: p.reject.confirm }).click();
  await expect(d.getByText(p.reject.required)).toBeVisible();
  await d.locator('textarea').fill('Made-up reason');
  await d.getByRole('button', { name: p.reject.confirm }).press('Enter');
  await expect(d).toHaveCount(0);
  await expect.poll(async () => (await f.r.read(request, boss, no)).status).toBe('REJECTED');
  await context.close();
});
