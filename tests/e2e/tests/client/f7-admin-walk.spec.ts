import { expect, test } from '@playwright/test';
import { adminUrl } from './f2-pets.helpers';
import { asAdmin, snap } from './f7-ui.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');

const MENU = [
  'Dashboard',
  'Applications',
  'Pet Registry',
  'Owners',
  'Reports',
  'Assign Requests',
  'Users & Roles',
  'Settings',
];

test('every admin menu item loads real data; header search', async ({ browser, request }) => {
  const { context, page, seen } = await asAdmin(browser, request);
  const calls: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.request().method() === 'GET')
      calls.push(`${r.status()} ${r.url().replace(/.*\/api\/v1\//, '')}`);
  });
  await page.goto(adminUrl + '/');
  for (const item of MENU) {
    calls.length = 0;
    await page.locator('aside').getByRole('link', { name: item }).click();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('banner')).toContainText(item);
    await page.waitForTimeout(1500);
    console.log(item, '|', calls.filter((c) => !c.includes('notifications')).join(', '));
    await snap(page, `walk-${item.replace(/\W+/g, '-').toLowerCase()}`);
  }
  const search = page.getByRole('banner').getByRole('combobox');
  const url = page.url();
  calls.length = 0;
  await search.fill('Biscuit');
  await search.press('Enter');
  await page.waitForTimeout(800);
  console.log('header search: url changed', page.url() !== url, 'requests', calls.length);
  await snap(page, 'walk-header-search');
  expect(seen).toEqual([]);
  await context.close();
});
