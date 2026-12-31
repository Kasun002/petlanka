import { expect, test } from '@playwright/test';
import { box, en, f, group, out, scratch, search, signedIn } from './search.helpers';

scratch();
const GROUPS = [en.nav.applications, en.nav.petRegistry, en.nav.owners];

test('each result type goes to the right place', async ({ browser, request }) => {
  f.scratchSql(`update "Pet" set colour = 'Brown' where id in ('qp6','qp7','qp8');`);
  const { context, page, seen, calls, urls } = await signedIn(browser, request);
  await box(page).pressSequentially('Qa', { delay: 60 });
  for (const name of GROUPS) await expect(group(page, name).getByRole('option')).toHaveCount(5);
  expect(calls.length).toBe(3);
  await page.screenshot({ path: `${out}/results-1440-en.png` });

  for (const nth of [0, 1]) {
    // the second round starts on a detail page of the same kind
    await search(page, 'Qa');
    const row = group(page, en.nav.applications).getByRole('option').nth(nth);
    const number = (await row.innerText()).match(/PL-APP-\d{4}-\d+/)![0];
    await row.click();
    await expect(page).toHaveURL(/\/applications\/qa[\w-]+$/);
    await expect(page.locator('main')).toContainText(number);
    await expect(box(page)).toHaveValue('');
    // qp6 to qp8 have a colour, the others none
    const pet = (await page.locator('main').innerText()).match(/Qa Pet (\d)/)![1]!;
    const colour = Number(pet) >= 6 ? 'Male · Brown' : 'Male';
    await expect(page.getByText(colour, { exact: true })).toBeVisible();
    await expect(page.locator('main')).not.toContainText('· null');
  }
  for (const name of ['Qa Pet 3', 'Qa Pet 4']) {
    await search(page, name);
    await group(page, en.nav.petRegistry).getByRole('option').first().click();
    await expect(page).toHaveURL(new RegExp(`/pets/qp${name.slice(-1)}$`));
    await expect(page.locator('main')).toContainText(name);
  }
  const filter = page.getByPlaceholder(f.texts('owners').filters.searchPlaceholder);
  for (const [term, name] of [
    ['200000000001', 'Qa Main Owner'],
    ['+94710000003', 'Qa Inactive Owner'],
  ]) {
    await search(page, term);
    await group(page, en.nav.owners).getByRole('option', { name }).click();
    await expect(page).toHaveURL(/\/owners$/);
    await expect(filter).toHaveValue(term);
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr')).toContainText(name);
  }
  await page.screenshot({ path: `${out}/owners-filtered.png` });
  expect(urls.filter((u) => /200000000001|94710000003|search|[?#]/.test(u))).toEqual([]);
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  expect(stored).not.toMatch(/200000000001|94710000003/);
  expect(seen).toEqual([]);
  await context.close();
});

test('number, microchip, email and name fields are searched', async ({ browser, request }) => {
  f.scratchSql(`update "Pet" set microchip = '999000111222333' where id = 'qp5';`);
  const { context, page } = await signedIn(browser, request);
  const number = f.scratchSql(`select seq from "Application" where id='qa4'`).trim();
  await search(page, `PL-APP-${new Date().getFullYear()}-${number.padStart(5, '0')}`);
  await expect(group(page, en.nav.applications).getByRole('option')).toHaveCount(1);
  await search(page, '999000111222333');
  await expect(group(page, en.nav.petRegistry).getByRole('option')).toContainText('Qa Pet 5');
  await expect(group(page, en.nav.applications).getByRole('option')).toContainText('Qa Pet 5');
  await search(page, 'INACTIVE.OWNER@test.lk');
  await expect(page.getByRole('option')).toHaveCount(1);
  await context.close();
});

test('keyboard and roles', async ({ browser, request }) => {
  const { context, page } = await signedIn(browser, request);
  const input = page.getByRole('combobox', { name: en.header.searchPlaceholder });
  await expect(input).toHaveAttribute('aria-expanded', 'false');
  await input.focus();
  await search(page, 'Qa');
  const options = page.getByRole('option');
  await expect(options).toHaveCount(15);
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('listbox', { name: en.search.results })).toBeVisible();
  const active = async (n: number) => {
    await expect(options.nth(n)).toHaveAttribute('aria-selected', 'true');
    await expect(input).toHaveAttribute(
      'aria-activedescendant',
      (await options.nth(n).getAttribute('id'))!,
    );
    await expect(options.nth(n)).toBeInViewport();
  };
  await active(0);
  await input.press('ArrowUp');
  await active(14);
  await input.press('ArrowDown');
  await active(0);
  for (let i = 0; i < 6; i += 1) await input.press('ArrowDown');
  await active(6);
  await input.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(input).toHaveAttribute('aria-expanded', 'false');
  await input.press('ArrowDown');
  await expect(options).toHaveCount(15);
  await input.press('Tab');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await input.focus();
  await expect(options).toHaveCount(15);
  await page.locator('main').click({ position: { x: 5, y: 5 } });
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await input.focus();
  await search(page, 'Qa Pet'); // a new term: back to the first row
  await input.press('ArrowDown');
  await input.press('ArrowDown');
  const id = (await input.getAttribute('aria-activedescendant'))!;
  const picked = await page.locator(`[id="${id}"]`).innerText();
  await input.press('Enter');
  await expect(page.locator('main')).toContainText(picked.match(/PL-APP-\d{4}-\d+/)![0]);
  await context.close();
});

test('a reviewer sees no owners and only assigned applications', async ({ browser, request }) => {
  const reviewer = await f.staff(request, 'MODERATOR');
  f.scratchSql(`update "Application" set "assigneeId" = '${reviewer.id}' where id = 'qa2';`);
  const { context, page, seen, calls } = await signedIn(browser, request, reviewer);
  await search(page, 'Qa');
  await expect(group(page, en.nav.applications).getByRole('option')).toHaveCount(1);
  await expect(group(page, en.nav.applications).getByRole('option')).toContainText('Qa Pet 2');
  await expect(group(page, en.nav.owners)).toHaveCount(0);
  await page.screenshot({ path: `${out}/reviewer-1440-en.png` });
  for (const term of ['Qa Pet 6', '200000000002', '1']) {
    await search(page, term);
    const rows = group(page, en.nav.applications).getByRole('option');
    for (const text of await rows.allInnerTexts()) expect(text).toContain('Qa Pet 2');
  }
  expect(calls.filter((u) => u.includes('/admin/owners'))).toEqual([]);
  await search(page, 'Qa Pet 2');
  await group(page, en.nav.applications).getByRole('option').click();
  await expect(page).toHaveURL(/\/applications\/qa2$/);
  await page.goto('/owners');
  await expect(page).not.toHaveURL(/\/owners$/);
  expect(seen).toEqual([]);
  await context.close();
});
