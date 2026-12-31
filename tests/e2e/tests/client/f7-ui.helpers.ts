import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { adminLogin, adminUrl, clientUrl, open, storage, type Tokens } from './f2-pets.helpers';
import * as ui from './f3-apply.ui';
import * as h from './f3-apply.helpers';
import { out } from './f7.helpers';

export const en = (app: 'client' | 'admin', ns: string, lang = 'en') =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require(`../../../../apps/${app}/src/i18n/locales/${lang}/${ns}.json`);

export const asClient = (browser: Browser, t: Tokens, lang = 'en', width = 1440) =>
  open(browser, clientUrl, storage(t, { id: '', type: 'client' }, lang), {
    width,
    height: width < 768 ? 800 : 900,
  });

export const asAdmin = async (
  browser: Browser,
  request: APIRequestContext,
  { lang = 'en', width = 1440, who }: { lang?: string; width?: number; who?: Tokens } = {},
) => {
  const boss = who ?? (await adminLogin(request));
  const { admin } = boss as Awaited<ReturnType<typeof adminLogin>>;
  return open(browser, adminUrl, storage(boss, { ...admin, type: 'admin' }, lang), {
    width,
    height: width < 768 ? 800 : 900,
  });
};

export const bell = (page: Page) =>
  page.locator('header button[aria-expanded]:visible').filter({ has: page.locator('svg') });
export const panel = (page: Page) => page.locator('div.shadow-xl:visible');
export const snap = (page: Page, name: string, fullPage = false) =>
  page.screenshot({ path: `${out}/${name}.png`, fullPage });

/** No page scroll, the element (if any) inside the viewport, no raw translation keys. */
export const fits = async (page: Page, label: string, inside = false) => {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect.soft(extra, `${label} page overflow`).toBeLessThanOrEqual(0);
  if (inside) {
    const box = (await panel(page).boundingBox())!;
    expect.soft(box.x, `${label} left`).toBeGreaterThanOrEqual(0);
    expect
      .soft(box.x + box.width, `${label} right`)
      .toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
    expect
      .soft(box.y + box.height, `${label} bottom`)
      .toBeLessThanOrEqual(page.viewportSize()!.height);
  }
  expect
    .soft(await page.locator('body').innerText(), `${label} raw keys`)
    .not.toMatch(/\b(notifications|general|fees|districts|result|closed|help)\.[a-z]/i);
};

/** Step 2 of the apply flow with the vaccination record attached. */
export const paymentStep = async (page: Page, lang = 'en') => {
  await ui.toStep2(page, lang, h.chip());
  await ui.attach(page, ui.texts(lang).documents.vaccination, ui.INPUT.record);
};
