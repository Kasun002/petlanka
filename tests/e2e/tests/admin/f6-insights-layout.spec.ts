import { expect, test, type Page } from '@playwright/test';
import { overflow } from '../client/f2-pets.helpers';
import * as f from './f6-insights.helpers';

test.skip(!process.env['QA_F6'], 'needs the docker compose stack; set QA_F6=1');
test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(180_000);
  await f.startScratch();
  f.seed();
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

test('phone, tablet and desktop widths in en, si and ta with long names', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const problems: string[] = [];
  for (const lang of ['en', 'si', 'ta']) {
    const { context, page, seen } = await f.as(browser, request, f.BOSS, lang);
    // the long names are the newest owner and, on the dashboard, the newest application
    f.scratchSql(`update "Application" set "ownerId"='qo-long', "petId"='qp-long' where id='qa8';`);
    for (const width of [390, 768, 834, 1024, 1440]) {
      await page.setViewportSize({ width, height: width < 800 ? 1000 : 900 });
      for (const [path, ns] of PAGES) {
        await page.goto(path);
        await expect(page.locator('main [role=status]')).toHaveCount(0);
        if (ns !== 'reports') await expect(page.locator('tbody')).toContainText(f.LONG_NAME);
        await page.waitForLoadState('networkidle');
        if ((await overflow(page)) > 0)
          problems.push(`${ns} ${lang} ${width}: page scrolls sideways`);
        const clipped = await page
          .locator('main td div, main .grid p')
          .evaluateAll((els) =>
            els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent),
          );
        if (clipped.length) problems.push(`${ns} ${lang} ${width}: clipped ${clipped.join('|')}`);
        await shot(page, `${ns}-${width}-${lang}`);
      }
    }
    problems.push(...seen);
    await context.close();
  }
  expect(problems).toEqual([]);
});

test('a reviewer sees no revenue, owners or reports', async ({ browser, request }) => {
  const reviewer = await f.staff(request, 'MODERATOR');
  f.scratchSql(`update "Application" set "assigneeId"='${reviewer.id}' where id in ('qa3','qa6');`);
  const { context, page, seen } = await f.as(browser, request, reviewer);
  const calls: string[] = [];
  page.on('request', (r) => calls.push(r.url()));
  await page.goto('/');
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(stat(page, en.d.stats.pending)).toContainText('2');
  await expect(page.getByText(en.d.stats.revenue)).toHaveCount(0);
  for (const name of [/^Owners/, /^Reports/, /^Assign/])
    await expect(page.getByRole('link', { name })).toHaveCount(0);
  await shot(page, 'dashboard-reviewer');
  for (const path of ['/owners', '/reports']) {
    await page.goto(path);
    await expect(page).toHaveURL(/:5174\/$/);
  }
  expect(calls.filter((u) => /admin\/(owners|reports)|unassigned/.test(u))).toEqual([]);
  expect(seen).toEqual([]);
  await context.close();
});

test('walkthrough (video)', async ({ browser, request }) => {
  const size = { width: 1280, height: 720 };
  const reviewer = f.scratchSql(`select email from "Admin" where role='MODERATOR'`).trim();
  expect(reviewer).toBeTruthy();
  const context = await browser.newContext({
    viewport: size,
    baseURL: 'http://localhost:5174',
    recordVideo: { dir: `${f.out}/raw`, size },
  });
  await f.toScratch(context);
  const page = await context.newPage();
  const pause = () => page.waitForTimeout(2200); // only so a person can follow
  const become = async (lang: string) => {
    const s = await f.login(request);
    await page.goto('/login');
    await page.evaluate(
      ([s, lang]) => {
        const { id, role, firstName, lastName } = s.admin;
        localStorage.setItem('accessToken', s.accessToken);
        localStorage.setItem('refreshToken', s.refreshToken);
        localStorage.setItem('user', JSON.stringify({ id, role, type: 'admin' }));
        localStorage.setItem('adminDisplayName', `${firstName} ${lastName}`);
        localStorage.setItem('petlanka_lang', lang);
      },
      [s, lang] as const,
    );
    await page.goto('/');
  };
  await become('en');
  await pause();
  await page.getByRole('link', { name: /^Owners/ }).click();
  await pause();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await pause();
  await page
    .getByPlaceholder(en.o.filters.searchPlaceholder)
    .pressSequentially('inactive', { delay: 80 });
  await pause();
  await page.getByRole('link', { name: /^Reports/ }).click();
  await pause();
  for (const lang of ['si', 'ta']) {
    await become(lang);
    await pause();
    await page.goto('/reports');
    await pause();
  }
  const video = page.video()!;
  await context.close();
  await video.saveAs(`${f.out}/video.webm`);
  await video.delete();
});
