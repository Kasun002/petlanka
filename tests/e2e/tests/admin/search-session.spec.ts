import { expect, test } from '@playwright/test';
import { box, en, f, group, out, scratch, search, signedIn } from './search.helpers';

scratch();

test('logout clears the term', async ({ browser, request }) => {
  const second = await f.staff(request, 'ADMIN');
  const { context, page } = await signedIn(browser, request);
  await search(page, '+94710000001');
  await group(page, en.nav.owners).getByRole('option').click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  // moving on before logging out leaves the Owners entry behind in the tab's history
  await page.getByRole('link', { name: en.nav.dashboard }).first().click();
  await box(page).fill('200000000002');
  await page.getByRole('button', { name: en.nav.logout }).click();
  await expect(page).toHaveURL(/\/login$/);
  // the next person at this browser
  await page.getByPlaceholder(f.texts('auth').login.emailPlaceholder).fill(second.email);
  await page.locator('input[type=password]').fill(second.password);
  await page.getByRole('button', { name: f.texts('auth').login.submitBtn }).click();
  await expect(box(page)).toHaveValue('');
  await box(page).focus();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await box(page).blur();
  const filter = page.getByPlaceholder(f.texts('owners').filters.searchPlaceholder);
  for (let i = 0; i < 5 && !(await filter.count()); i += 1) {
    await page.goBack();
    await page.waitForTimeout(700);
  }
  // Back really reached the Owners entry, and it is unfiltered
  await expect(filter).toHaveValue('');
  await expect.poll(() => page.locator('tbody tr').count()).toBeGreaterThan(1);
  await page.screenshot({ path: `${out}/after-logout-back.png` });
  await context.close();
});

test('the picked owner term is used once', async ({ browser, request }) => {
  const { context, page } = await signedIn(browser, request);
  const filter = page.getByPlaceholder(f.texts('owners').filters.searchPlaceholder);
  const state = () => page.evaluate(() => JSON.stringify(history.state));
  const pick = async () => {
    await search(page, '+94710000001');
    await group(page, en.nav.owners).getByRole('option').click();
    await expect(filter).toHaveValue('+94710000001');
    expect(await state()).not.toContain('94710000001');
  };
  await pick();
  await page.reload();
  await expect(filter).toHaveValue('');
  await pick();
  // the Dashboard has to be on screen before Back, or the Owners page is never left
  const away = async () => {
    await page.getByRole('link', { name: en.nav.dashboard }).first().click();
    await expect(filter).toHaveCount(0);
  };
  await away();
  await page.goBack();
  await expect(filter).toHaveValue('');
  await page.goForward();
  await expect(filter).toHaveCount(0);
  await page.goBack();
  await expect(filter).toHaveValue('');
  await pick();
  await page.getByRole('link', { name: en.nav.owners }).first().click();
  await expect(filter).toHaveValue('');
  // logging out from the filtered page itself
  await pick();
  await page.getByRole('button', { name: en.nav.logout }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/login$/);
  await context.close();
});
