import { expect, test, type Page } from '@playwright/test';
import * as f from './f6-insights.helpers';

test.skip(!process.env['QA_F6'], 'needs the docker compose stack; set QA_F6=1');
test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(180_000);
  await f.startScratch();
});
test.afterAll(() => f.stopScratch());

const PAGES = [
  ['/', 'dashboard'],
  ['/owners', 'owners'],
  ['/reports', 'reports'],
] as const;
const en = { d: f.texts('dashboard'), o: f.texts('owners'), r: f.texts('reports') };
const shot = async (page: Page, name: string) => {
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${f.out}/${name}.png`, fullPage: true });
};
/** The stat card with this label. */
const stat = (page: Page, label: string) => page.getByText(label, { exact: true }).locator('..');

test('empty states', async ({ browser, request }) => {
  const { context, page, seen } = await f.as(browser, request);
  await page.goto('/');
  await expect(page.getByText(en.d.empty)).toBeVisible();
  await expect(stat(page, en.d.stats.revenue)).toContainText('Rs. 0');
  await expect(page.getByText(en.d.testData)).toHaveCount(0);
  await shot(page, 'empty-dashboard');
  await page.goto('/owners');
  await expect(page.getByText(en.o.empty)).toBeVisible();
  await shot(page, 'empty-owners');
  await page.goto('/reports');
  await expect(page.getByText(en.r.monthly.empty)).toBeVisible();
  await expect(page.getByText(en.r.byDistrict.empty)).toBeVisible();
  await expect(stat(page, en.r.summary.processing)).toContainText('—');
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/);
  await shot(page, 'empty-reports');
  expect(seen).toEqual([]);
  await context.close();
});

test('loading and error states in en, si and ta', async ({ browser, request }) => {
  for (const lang of ['en', 'si', 'ta']) {
    const { context, page } = await f.as(browser, request, f.BOSS, lang);
    for (const [path, ns] of PAGES) {
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      const api = new RegExp(`/admin/${ns}(\\?|$)`);
      // 500 on two screens, no response at all on the third
      await page.route(api, async (route) => {
        await held;
        await (ns === 'reports' ? route.abort() : route.fulfill({ status: 500, json: {} }));
      });
      await page.goto(path);
      await expect(page.locator('main [role=status]')).toBeVisible();
      release();
      await expect(page.getByRole('alert')).toHaveText(f.texts(ns, lang).loadError);
      await shot(page, `error-${ns}-${lang}`);
      await page.unroute(api);
    }
    await context.close();
  }
});

test('dashboard and reports show the figures', async ({ browser, request }) => {
  f.seed();
  const { context, page, seen } = await f.as(browser, request);
  await page.goto('/');
  await expect(stat(page, en.d.stats.pets)).toContainText('9');
  await expect(stat(page, en.d.stats.licences)).toContainText('2');
  await expect(stat(page, en.d.stats.pending)).toContainText('4');
  await expect(stat(page, en.d.stats.revenue)).toContainText('Rs. 224');
  await expect(stat(page, en.d.stats.revenue)).toContainText(en.d.testData);
  await expect(page.locator('tbody tr')).toHaveCount(5);
  await shot(page, 'dashboard-1440-en');
  await page.locator('tbody tr').first().getByRole('link', { name: en.d.review }).click();
  await expect(page).toHaveURL(/\/applications\/qa8$/);
  await page.goBack();
  await page.getByRole('link', { name: en.d.viewAll }).click();
  await expect(page).toHaveURL(/\/applications$/);
  await page.goto('/reports');
  await expect(stat(page, en.r.summary.total)).toContainText('8');
  await expect(stat(page, en.r.summary.processing)).toContainText('3.5 days');
  await expect(stat(page, en.r.summary.revenueYtd)).toContainText('Rs. 254');
  await shot(page, 'reports-1440-en');
  // a million is shortened; with no mocked payment the test-data label goes
  f.scratchSql(
    `update "Application" set "feeAmount" = 1840000 - 96 where id = 'qa8'; update "Application" set "mockPayment" = false;`,
  );
  await page.goto('/');
  await expect(stat(page, en.d.stats.revenue)).toContainText('Rs. 1.84M');
  await expect(page.getByText(en.d.testData)).toHaveCount(0);
  f.scratchSql(
    `update "Application" set "feeAmount" = 128 where id = 'qa8'; update "Application" set "mockPayment" = true;`,
  );
  expect(seen).toEqual([]);
  await context.close();
});

test('owners search, filters and paging', async ({ browser, request }) => {
  const { context, page, seen } = await f.as(browser, request);
  await page.goto('/owners');
  const rows = page.locator('tbody tr');
  await expect(rows).toHaveCount(10);
  await page.getByRole('button', { name: '3', exact: true }).click();
  await expect(rows).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
  const search = page.getByPlaceholder(en.o.filters.searchPlaceholder);
  await search.pressSequentially('inactive.owner'); // from page 3: back to page 1
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Qa Inactive Owner');
  await shot(page, 'owners-search');
  await search.fill('   ');
  await expect(rows).toHaveCount(10);
  await search.fill('%');
  await expect(page.getByText(en.o.empty)).toBeVisible();
  await search.fill('');
  await page.getByLabel(en.o.table.status).selectOption('INACTIVE');
  await expect(rows).toHaveCount(1);
  await page.getByLabel(en.o.table.district).selectOption('Matara');
  await expect(page.getByText(en.o.empty)).toBeVisible();
  await page.getByLabel(en.o.table.status).selectOption('');
  await expect(rows).toHaveCount(10);
  await expect(page.getByText('of 20', { exact: false })).toBeVisible();
  expect(seen).toEqual([]);
  await context.close();
});
