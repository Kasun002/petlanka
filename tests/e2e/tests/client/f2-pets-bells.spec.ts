import { test, expect, type Page } from '@playwright/test';
import {
  adminLogin,
  adminUrl,
  clientLogin,
  clientUrl,
  open,
  overflow,
  shot,
  storage,
  type Tokens,
} from './f2-pets.helpers';
import { fixture } from './f2-bells.fixture';

test.skip(!process.env['QA_F2'], 'needs the docker compose stack; set QA_F2=1');
test.describe.configure({ timeout: 180_000 });

const SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];
const LANGS = ['en', 'si', 'ta'] as const;

/** Real mouse clicks only. `routes[i]` is where item i must lead. */
const exercise = async (
  page: Page,
  start: string,
  routes: string[],
  label: string,
  lang: string,
) => {
  const { width, height } = page.viewportSize()!;
  const bell = page.locator('header div.relative:visible > button:not(input)').last();
  const panel = page.locator('div.shadow-xl:visible');
  const items = panel.locator('li > button');
  const openPanel = async () => {
    await bell.click();
    await expect(panel).toHaveCount(1);
  };
  await fixture(page, routes);
  await page.goto(start);
  await page.waitForLoadState('networkidle');

  // Tamil client header already overflows at 768 (older than f2): the panel must not add to it
  const closed = await overflow(page);
  if (closed > 0) console.log(`${label} overflows by ${closed}px with the panel closed`);
  await openPanel();
  await expect(items).toHaveCount(routes.length);
  const box = (await panel.boundingBox())!;
  expect.soft(box.x, `${label} left edge`).toBeGreaterThanOrEqual(0);
  expect.soft(box.x + box.width, `${label} right edge`).toBeLessThanOrEqual(width + 0.5); // subpixel
  expect.soft(box.y + box.height, `${label} bottom edge`).toBeLessThanOrEqual(height);
  expect.soft(await overflow(page), `${label} page overflow`).toBeLessThanOrEqual(closed);
  const text = await panel.innerText();
  expect.soft(text, `${label} raw keys`).not.toMatch(/notifications\.|shell:/);
  if (lang !== 'en')
    expect
      .soft(text, `${label} English left`)
      .not.toMatch(/Notification|application|request|ago|read/i);
  await page.screenshot({ path: `../../qa-artifacts/f2-pets/bell-${label}.png` });

  await page.mouse.click(5, height / 2); // outside
  await expect(panel).toHaveCount(0);
  await openPanel();
  await bell.click(); // the bell toggles
  await expect(panel).toHaveCount(0);

  for (const [i, route] of routes.entries()) {
    await page.goto(start);
    await openPanel();
    await items.nth(i).click();
    const target =
      route === '/assign'
        ? '/assign'
        : route === '/pets'
          ? `/pets/pet${i}`
          : `/applications/app${i}`;
    await expect(page, `${label} item ${i}`).toHaveURL(new RegExp(`${target}$`));
    await expect(panel).toHaveCount(0);
  }

  await page.goto(start);
  await openPanel();
  const badge = bell.locator('..').locator('span.bg-orange');
  await expect(badge).not.toHaveCount(0);
  await panel.locator('div.border-b button').click(); // mark all read
  await expect(panel).toHaveCount(1);
  await expect(panel.locator('div.border-b button')).toHaveCount(0);
  await expect(badge).toHaveCount(0);
};

test('client bell: mouse, 390/768/1440, en/si/ta', async ({ browser, request }) => {
  const tokens: Tokens = await clientLogin(request, 'nimal');
  const routes = ['/pets', '/applications', '/pets', '/applications', '/pets'];
  for (const size of SIZES)
    for (const lang of LANGS) {
      const items = storage(tokens, { id: '', type: 'client' }, lang);
      const { context, page, seen } = await open(browser, clientUrl, items, size);
      await exercise(page, '/pets', routes, `client-${lang}-${size.width}`, lang);
      expect.soft(seen.filter((m) => !m.includes('404'))).toEqual([]);
      await context.close();
    }
});

test('admin bell: mouse, 390/768/1440, en/si/ta', async ({ browser, request }) => {
  const admin = await adminLogin(request);
  const routes = ['/applications', '/assign', '/pets', '/applications', '/applications', '/assign'];
  for (const size of SIZES)
    for (const lang of LANGS) {
      const items = storage(admin, { ...admin.admin, type: 'admin' }, lang);
      const { context, page, seen } = await open(browser, adminUrl, items, size);
      await exercise(page, '/pets', routes, `admin-${lang}-${size.width}`, lang);
      expect.soft(seen.filter((m) => !m.includes('404'))).toEqual([]);
      await context.close();
    }
});
