import { test } from '@playwright/test';
import * as h from './sticky-headers.helpers';

// QA_STICKY=1 pnpm test:e2e sticky-headers --project=client --workers=1
test.skip(!process.env['QA_STICKY'], 'needs the docker compose stack; set QA_STICKY=1');
test.describe.configure({ mode: 'serial' });
test.setTimeout(600_000);

const SIZES = [
  [320, 568],
  [375, 667],
  [768, 600],
  [1024, 600],
  [1440, 600],
  [667, 375],
  [844, 390],
] as const;
let s: Awaited<ReturnType<typeof h.seedClient>>;
const report: string[] = [];

test.beforeAll(async ({ request }) => {
  h.resetLimit();
  s = await h.seedClient(request);
});
test.afterAll(() => console.log(`\nFINDINGS (${report.length})\n${report.join('\n')}`));

for (const lang of ['en', 'si', 'ta'])
  test(`client layout and sticky headers ${lang}`, async ({ browser }) => {
    h.resetLimit();
    const { page, seen, context } = await h.asClient(browser, s, lang);
    const routes = ['/home', '/pets', `/pets/${s.pet}`, '/apply', '/profile', 'profile-edit'];
    routes.push(`/applications/${s.app}`, `/applications/${s.respond}/respond`);
    for (const route of routes) {
      await page.setViewportSize({ width: 390, height: 844 });
      await h.go(page, route === 'profile-edit' ? '/profile' : route);
      if (route === 'profile-edit') await page.locator('main .p-2.rounded-lg').first().click();
      const name = route.replace(s.pet, 'ID').replace(s.app, 'ID').replace(s.respond, 'ID');
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => scrollTo(0, 0));
        const id = `${lang} ${name} ${width}x${height}`;
        const file = `${h.out}/audit/${lang}-${name.replace(/\W+/g, '_')}-${width}x${height}`;
        const wide = await h.overflows(page);
        if (wide) report.push(`OVERFLOW ${id}: ${wide}`);
        await page.screenshot({ path: `${file}.png` });
        const after = await h.scrollCheck(page);
        if (after.y > 0) {
          if (after.top !== 0) report.push(`NOT STICKY ${id}: top=${after.top} y=${after.y}`);
          if (after.h > height * 0.35)
            report.push(`TALL HEADER ${id}: ${after.h}px of ${height}`);
          await page.screenshot({ path: `${file}-scrolled.png` });
        }
        if (lang === 'en' || (lang === 'ta' && width === 320))
          for (const c of await h.covered(page)) report.push(`COVERED ${id}: ${c}`);
      }
    }
    for (const e of seen) report.push(`ERROR ${lang}: ${e}`);
    await context.close();
  });

test('guest pages', async ({ page }) => {
  for (const lang of ['en', 'si', 'ta']) {
    await page.goto('http://localhost:5173/login');
    await page.evaluate((l) => localStorage.setItem('petlanka_lang', l), lang);
    for (const route of ['/', '/login', '/login/verify', '/register'])
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.goto(`http://localhost:5173${route}`);
        await page.waitForLoadState('networkidle');
        const wide = await h.overflows(page);
        if (wide) report.push(`OVERFLOW ${lang} ${route} ${width}: ${wide}`);
      }
  }
});

const ADMIN = ['/', '/applications', '/owners', '/pets', '/reports', '/assign', '/users', '/settings'];

for (const lang of ['en', 'si', 'ta'])
  test(`admin headers ${lang}`, async ({ browser, request }) => {
    h.resetLimit();
    const { page, seen, context } = await h.asAdmin(browser, request, lang);
    const routes = [...ADMIN, `/applications/${s.app}`, `/applications/${s.app}/request-info`];
    routes.push(`/pets/${s.pet}`);
    for (const route of routes) {
      await page.setViewportSize({ width: 1440, height: 600 });
      await h.go(page, route);
      const name = route.replace(s.pet, 'ID').replace(s.app, 'ID');
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => document.querySelector('main')?.scrollTo(0, 0));
        const id = `admin ${lang} ${name} ${width}x${height}`;
        const file = `${h.out}/audit/admin-${lang}-${name.replace(/\W+/g, '_')}-${width}x${height}`;
        const wide = await h.overflows(page);
        if (wide) report.push(`OVERFLOW ${id}: ${wide}`);
        await page.screenshot({ path: `${file}.png` });
        const after = await h.scrollCheck(page);
        if (after.top !== 0) report.push(`NOT STICKY ${id}: top=${after.top} y=${after.y}`);
        const doc = await page.evaluate(() => scrollY);
        if (doc) report.push(`DOCUMENT SCROLLS ${id}: ${doc}`);
        if (after.y > 0) await page.screenshot({ path: `${file}-scrolled.png` });
        if (lang === 'en')
          for (const c of await h.covered(page)) report.push(`COVERED ${id}: ${c}`);
      }
    }
    for (const e of seen) report.push(`ERROR admin ${lang}: ${e}`);
    await context.close();
  });
