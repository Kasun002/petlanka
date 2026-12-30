import { expect, test, type Page } from '@playwright/test';
import { overflow } from '../client/f2-pets.helpers';
import * as f from './f6-insights.helpers';

test.skip(!process.env['QA_F6'], 'needs the docker compose stack; set QA_F6=1');
test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  test.setTimeout(180_000);
  await f.startScratch();
  f.seed();
  f.scratchSql(`update "Application" set "ownerId"='qo-long', "petId"='qp-long' where id='qa8';`);
});
test.afterAll(() => f.stopScratch());

const PAGES = [
  ['/', 'dashboard'],
  ['/applications', 'applications'],
  ['/applications/qa6', 'application-review'],
  ['/applications/qa6/request-info', 'request-info'],
  ['/pets', 'pets'],
  ['/pets/qp-long', 'pet-detail'],
  ['/owners', 'owners'],
  ['/reports', 'reports'],
  ['/assign', 'assign'],
  ['/users', 'users'],
  ['/settings', 'settings'],
] as const;

/** Layout faults of the page as it is now. */
const faults = async (page: Page, where: string, width: number) => {
  const found: string[] = [];
  if ((await overflow(page)) > 0) found.push(`${where}: page scrolls sideways`);
  const dom = await page.evaluate(() => {
    const h1 = document.querySelector('header h1')!;
    const header = h1.closest('header')!;
    const box = (e: Element) => e.getBoundingClientRect();
    return {
      title: h1.scrollWidth > h1.clientWidth + 1 || box(h1).height > box(header).height,
      lines: Math.round(box(h1).height / parseFloat(getComputedStyle(h1).lineHeight)),
      lower: [...document.querySelectorAll('th')].filter(
        (e) => getComputedStyle(e).textTransform !== 'uppercase',
      ).length,
    };
  });
  if (dom.title) found.push(`${where}: title does not fit the header`);
  if (dom.lines > 1)
    test.info().annotations.push({ type: 'title-lines', description: `${where} ${dom.lines}` });
  if (dom.lower) found.push(`${where}: ${dom.lower} headers not in capitals`);
  const search = await page.locator('header input').isVisible();
  const role = await page.locator('header span.uppercase').isVisible();
  if (search !== width >= 1280 || role !== width >= 1280)
    found.push(`${where}: search/name at wrong width`);
  return found;
};

test('every admin page at 390 to 1440 in en, si and ta', async ({ browser, request }) => {
  test.setTimeout(400_000);
  const problems: string[] = [];
  for (const lang of ['en', 'si', 'ta']) {
    const { context, page, seen } = await f.as(browser, request, f.BOSS, lang);
    for (const width of [390, 768, 834, 1024, 1279, 1280, 1440]) {
      await page.setViewportSize({ width, height: width < 800 ? 1000 : 900 });
      for (const [path, name] of PAGES) {
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await page.waitForLoadState('networkidle');
        await expect(page.locator('main [role=status]')).toHaveCount(0);
        problems.push(...(await faults(page, `${name} ${lang} ${width}`, width)));
        if (path === '/' && width >= 768) {
          // Status and Review are on screen without scrolling the table
          const hidden = await page
            .locator('main table')
            .evaluate((t) => t.scrollWidth - t.parentElement!.clientWidth);
          if (hidden > 0) problems.push(`dashboard ${lang} ${width}: table hides ${hidden}px`);
        }
        await page.screenshot({ path: `${f.out}/${name}-${width}-${lang}.png`, fullPage: true });
      }
    }
    problems.push(...seen);
    await context.close();
  }
  expect(problems).toEqual([]);
});

test('each role: menu entries and sign out below 1280', async ({ browser, request }) => {
  test.setTimeout(180_000);
  const manager = await f.staff(request, 'ADMIN');
  const reviewer = await f.staff(request, 'MODERATOR');
  const all = ['/', '/applications', '/pets', '/owners', '/reports', '/assign'];
  const menus = [
    ['super', f.BOSS, [...all, '/users', '/settings']],
    ['manager', manager, [...all, '/settings']],
    ['reviewer', reviewer, ['/', '/applications', '/pets', '/settings']],
  ] as const;
  for (const [role, who, links] of menus) {
    for (const [width, height] of [
      [390, 600],
      [768, 1000],
      [844, 390],
      [1024, 768],
      [1279, 800],
    ] as const) {
      const { context, page, seen } = await f.as(browser, request, who, 'en', { width, height });
      // Known minor defect: at sign-out Super Admin and Manager send one badge request with no token.
      const stray: string[] = [];
      page.on('response', (r) => {
        if (r.status() < 400) return;
        const anonymous = !r.request().headers()['authorization'];
        stray.push(`${r.status()} ${new URL(r.url()).pathname}${anonymous ? ' no token' : ''}`);
      });
      await page.goto('/');
      const burger = page.getByRole('button', { name: 'Open menu' });
      if (width < 1024) await burger.click();
      else await expect(burger).toBeHidden();
      const hrefs = await page
        .locator('aside a')
        .evaluateAll((a) => a.map((e) => e.getAttribute('href')));
      expect(hrefs, `${role} ${width}`).toEqual(links);
      const out = page.getByRole('button', { name: 'Log out' });
      await out.scrollIntoViewIfNeeded();
      await expect(out).toBeInViewport();
      await page.screenshot({ path: `${f.out}/menu-${role}-${width}.png` });
      await out.click();
      await expect(page).toHaveURL(/\/login$/);
      expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
      await page.waitForLoadState('networkidle');
      expect(stray, `${role} ${width}`).toEqual([]);
      expect(seen.filter((m) => !m.includes('401 (Unauthorized)'))).toEqual([]);
      await context.close();
    }
  }
});
