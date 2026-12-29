import { test, expect } from '@playwright/test';
import * as f from './f5-assign.helpers';
import * as u from './f5-assign-ui.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
f.ownSubmitBudget();
test.afterAll(async ({ request }) => f.cleanUp(request));

test('emptied last page, and the current holder in a multi reassign', async ({
  browser,
  request,
}) => {
  test.setTimeout(90_000);
  const sa = await f.seed(request);
  const name = `Edge${f.run}`;
  for (let i = 0; i < 11; i += 1) await f.staff(request, 'MODERATOR', name);
  const holder = await f.staff(request, 'ADMIN', `Holder${f.run}`);
  const { list } = await f.applications(request, 2);
  await f.assign(
    request,
    sa,
    list.map((a) => [a.id, holder.id, null]),
  );
  const { page, seen, context } = await u.as(browser, request, u.BOSS);
  const t = u.texts('users');
  const a = u.texts('assign');
  await page.goto('/users');
  await page.getByPlaceholder(t.filters.searchPlaceholder).fill(name);
  await page.getByLabel(t.table.status).selectOption('ACTIVE');
  await expect(page.locator('tbody tr')).toHaveCount(10);
  await page.getByRole('button', { name: '2', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.locator('tbody').getByRole('button', { name: t.actions.deactivate }).click();
  await page.getByRole('dialog').getByRole('button', { name: t.actions.deactivate }).click();
  await expect(page.locator('tbody tr')).toHaveCount(10);
  await u.shot(page, 'users-back-to-page-1');

  await page.goto('/assign');
  await page.getByRole('button', { name: new RegExp(`Holder${f.run}`) }).click();
  const options = page.getByRole('dialog').locator('option', { hasText: `Holder${f.run}` });
  for (const app of list) {
    await page.getByRole('checkbox', { name: a.select.replace('{{number}}', app.number) }).check();
  }
  await page.getByRole('button', { name: a.assignSelected }).click();
  await expect(page.getByRole('dialog').locator('option').nth(1)).toBeAttached();
  await expect(options).toHaveCount(0);
  expect(seen).toEqual([]);
  await context.close();
});
