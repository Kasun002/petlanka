import { expect, test, type Page } from '@playwright/test';
import { adminLogin, adminUrl, clientUrl, storage } from './f2-pets.helpers';
import * as h from './sticky-headers.helpers';

// QA_STICKY=1 pnpm test:e2e sticky-headers.spec --project=client --workers=1
test.skip(!process.env['QA_STICKY'], 'needs the docker compose stack; set QA_STICKY=1');

const PHONE = { width: 390, height: 720 };
const DESK = { width: 1280, height: 720 };
test.use({ video: { mode: 'on', size: DESK }, viewport: PHONE });

const shot = (page: Page, name: string) => page.screenshot({ path: `${h.out}/${name}.png` });
const top = (page: Page, sel: string) =>
  page.locator(sel).filter({ visible: true }).first().boundingBox().then((b) => Math.round(b!.y));
const wheel = async (page: Page, dy = 900) => {
  await page.mouse.move(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2);
  await page.mouse.wheel(0, dy);
  await page.waitForTimeout(700);
};

let s: Awaited<ReturnType<typeof h.seedClient>>;
test.beforeAll(async ({ request }) => {
  test.setTimeout(180_000);
  h.resetLimit();
  s = await h.seedClient(request);
});

test.afterEach(async ({ page }, info) => {
  const video = info.title.startsWith('headers') ? page.video() : null;
  await page.close();
  await video?.saveAs(`${h.out}/video.webm`);
});

test('headers stay put while scrolling, on phone and desktop', async ({ page, request }) => {
  test.setTimeout(120_000);
  const seen: string[] = [];
  page.on('console', (m) => m.type() === 'error' && seen.push(m.text()));
  page.on('pageerror', (e) => seen.push(e.message));
  page.on('response', (r) => r.status() >= 400 && seen.push(`${r.status()} ${r.url()}`));
  const boss = await adminLogin(request);
  const admin = { ...storage(boss, { ...boss.admin, type: 'admin' }, 'en'), adminDisplayName: 'Qa Admin' };
  await page.addInitScript(
    (all) => {
      const items = location.port === '5173' ? all.client : all.admin;
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
    },
    { client: storage(s.tokens, { id: 'qa', type: 'client' }, 'en'), admin },
  );

  for (const [size, tag] of [[PHONE, 'phone'], [DESK, 'desktop']] as const) {
    await page.setViewportSize({ width: size.width, height: tag === 'phone' ? 568 : 500 });
    await h.go(page, `${clientUrl}/home`);
    await shot(page, `client-${tag}-1-before-scroll`);
    await wheel(page);
    await shot(page, `client-${tag}-2-after-scroll`);
    expect(await top(page, 'header')).toBe(0);
    // The bell still opens above the page after scrolling.
    await page.locator('header button[aria-expanded]').filter({ visible: true }).click();
    await expect(page.locator('header h2').filter({ visible: true })).toBeInViewport();
    await shot(page, `client-${tag}-3-notifications`);
    await page.keyboard.press('Escape');

    await h.go(page, `${adminUrl}/applications`);
    await shot(page, `admin-${tag}-1-before-scroll`);
    await wheel(page);
    await shot(page, `admin-${tag}-2-after-scroll`);
    expect(await top(page, 'header')).toBe(0);
    await page.locator('header button[aria-expanded]').filter({ visible: true }).click();
    await page.waitForTimeout(600);
    await shot(page, `admin-${tag}-3-notifications`);
    await page.keyboard.press('Escape');
  }

  // Search panel and modal over a scrolled page.
  await page.setViewportSize({ width: 1440, height: 600 });
  await h.go(page, `${adminUrl}/applications`);
  await wheel(page);
  await page.locator('header input').fill('Qa');
  const option = page.getByRole('option').first();
  await expect(option).toBeVisible();
  const box = (await option.boundingBox())!;
  const onTop = await page.evaluate(
    ([x, y]) => !!document.elementFromPoint(x!, y!)?.closest('[role=option]'),
    [box.x + box.width / 2, box.y + box.height / 2],
  );
  expect(onTop, 'search results drawn above the page').toBe(true);
  await shot(page, 'admin-desktop-4-search');
  // A row opened from a scrolled list starts at its top.
  await page.keyboard.press('Escape');
  await wheel(page);
  await page.locator('main tbody a').last().click();
  await expect(page).toHaveURL(/applications\/./);
  await expect.poll(() => page.locator('main').evaluate((m) => m.scrollTop)).toBe(0);

  await h.go(page, `${adminUrl}/applications/${s.app}`);
  await page.setViewportSize({ width: 390, height: 568 });
  await wheel(page, 3000);
  await page.getByRole('button', { name: /reject/i }).click();
  await expect(page.getByRole('dialog')).toBeInViewport();
  await shot(page, 'admin-phone-4-modal');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('link', { name: 'Settings' })).toBeInViewport();
  await page.waitForTimeout(500);
  await shot(page, 'admin-phone-5-drawer');
  await page.setViewportSize({ width: 667, height: 375 });
  await page.getByRole('button', { name: 'Log out' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeInViewport();
  await shot(page, 'admin-landscape-drawer');
  await page.getByRole('link', { name: 'Settings' }).click();

  await h.go(page, `${adminUrl}/applications/${s.app}`);
  await page.getByRole('button', { name: /reject/i }).click();
  await expect(page.getByRole('dialog')).toBeInViewport();
  await shot(page, 'admin-landscape-modal');
  await page.keyboard.press('Escape');

  // Apply: step 2 starts at the top; errors and focus are not under the header.
  await h.go(page, `${clientUrl}/apply`);
  await wheel(page, 3000);
  await page.locator('form button[type=submit]').click();
  await page.waitForTimeout(500);
  const header = (await page.locator('.page-header').boundingBox())!;
  const field = (await page.locator('input[name=name]').boundingBox())!;
  await shot(page, 'client-phone-4-apply-errors');
  expect.soft(field.y, 'focused field below header').toBeGreaterThanOrEqual(header.y + header.height);
  await page.locator('input[name=name]').fill('Qa Step');
  await page.locator('input[name=breed]').fill('Mixed');
  await page.locator('input[name=colour]').fill('Brown');
  await page.locator('select[name=sex]').selectOption('Male');
  await page.locator('input[name=dob]').fill('2024-03-04');
  await page.locator('input[name=microchip]').fill(`QA-ST-${Date.now().toString(36)}`);
  await page.locator('input[type=file]').last().setInputFiles({
    name: 'vaccination.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n'),
  });
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(/step=2/);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await shot(page, 'client-phone-5-apply-step2');
  await wheel(page);
  expect(await top(page, '.page-header')).toBe(0);

  // District closed (response altered in the browser only).
  await page.route('**/client/settings', async (route) => {
    const body = await (await route.fetch()).json();
    await route.fulfill({ json: { ...body, districts: ['Kandy'] } });
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(`${clientUrl}/apply`);
  await expect(page.locator('main h1')).toBeVisible();
  await shot(page, 'client-phone-6-district-closed');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(seen).toEqual([]);
});

test('admin request-info page keeps its top bar', async ({ browser, request }) => {
  const { page, context } = await h.asAdmin(browser, request);
  for (const [width, height] of [[375, 667], [844, 390], [768, 600], [1024, 600], [1440, 500]]) {
    await page.setViewportSize({ width: width!, height: height! });
    await h.go(page, `/applications/${s.app}/request-info`);
    const before = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let i = 0; i < 3; i += 1) await wheel(page, 2000);
    const y = await page.evaluate(() => scrollY);
    console.log(`request-info ${width}x${height}: document height ${before}, scrolled ${y}px`);
    if (width === 375) await shot(page, 'defect-admin-request-info-scrolled');
    expect.soft(y, `document scrolls at ${width}x${height}`).toBe(0);
  }
  await context.close();
});
