import { expect, test } from '@playwright/test';
import { adminLogin, adminUrl, open, storage } from '../client/f2-pets.helpers';
import { box, en, f, group, out, scratch, search, signedIn, SPECIAL } from './search.helpers';

scratch();
const api = (name: string) => new RegExp(`/admin/${name}\\?.*search=`);

test('loading, no results and error', async ({ browser, request }) => {
  const { context, page } = await signedIn(browser, request);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(api('pets'), async (route) => {
    await held;
    await route.fallback();
  });
  await box(page).fill('Qa');
  await expect(page.getByRole('status').filter({ hasText: en.search.loading })).toBeVisible();
  await page.screenshot({ path: `${out}/loading.png` });
  release();
  await expect(page.getByRole('option')).toHaveCount(15);
  await search(page, 'nothing-like-this');
  await expect(page.getByRole('status')).toHaveText(en.search.noResults);
  await box(page).press('Enter');
  await box(page).press('ArrowDown');
  await expect(page).toHaveURL(/5174\/$/);
  await page.screenshot({ path: `${out}/no-results.png` });
  await page.unroute(api('pets'));
  for (const fail of ['500', 'abort']) {
    await page.route(api('pets'), (r) =>
      fail === 'abort' ? r.abort() : r.fulfill({ status: 500, json: {} }),
    );
    await search(page, `Qa ${fail === 'abort' ? 'Pet' : 'Main'}`);
    await expect(page.getByRole('alert')).toHaveText(en.search.error);
    await page.screenshot({ path: `${out}/error.png` });
    await page.unroute(api('pets'));
    await search(page, 'Qa');
    await expect(page.getByRole('option')).toHaveCount(15);
  }
  await context.close();
});

test('a late earlier answer never replaces a newer one', async ({ browser, request }) => {
  const { context, page, seen, calls } = await signedIn(browser, request);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let done = 0;
  await page.route(/search=Qa\+Pet\+3/, async (route) => {
    await held;
    await route.fallback();
    done += 1;
  });
  await box(page).fill('Qa Pet 3');
  await expect.poll(() => calls.length).toBe(3);
  await search(page, 'Qa Pet 4');
  await expect(group(page, en.nav.petRegistry).getByRole('option')).toContainText('Qa Pet 4');
  release();
  await expect.poll(() => done).toBe(3);
  await page.waitForTimeout(1000);
  await expect(page.getByRole('option').filter({ hasText: 'Qa Pet 3' })).toHaveCount(0);
  await expect(group(page, en.nav.petRegistry).getByRole('option')).toContainText('Qa Pet 4');
  expect(seen).toEqual([]);
  await context.close();
});

test('special characters are searched literally', async ({ browser, request }) => {
  const { context, page, seen, urls } = await signedIn(browser, request);
  const bad: string[] = [];
  page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  let dialogs = 0;
  page.on('dialog', (d) => {
    dialogs += 1;
    void d.dismiss();
  });
  for (const term of ['%', '_', '\\', `O'Brien`, '"100%"', '<img', '&#+', SPECIAL]) {
    await search(page, term);
    await expect(group(page, en.nav.petRegistry).getByRole('option')).toHaveCount(1);
  }
  await expect(page.getByRole('option')).toContainText(SPECIAL);
  await page.screenshot({ path: `${out}/special-characters.png` });
  for (const term of [
    '\'; drop table "Pet"; --',
    '999999999',
    '99999999999999999999',
    'සිංහල தமிழ் 🐶',
    '../..?a=1',
  ]) {
    await search(page, term);
    await expect(page.getByRole('status')).toHaveText(en.search.noResults);
  }
  await box(page).fill('');
  await box(page).pressSequentially('x'.repeat(120));
  expect((await box(page).inputValue()).length).toBe(100);
  await expect(page.getByRole('status')).toHaveText(en.search.noResults);
  expect(dialogs).toBe(0);
  expect(bad).toEqual([]);
  expect(urls.filter((u) => /[?#%]/.test(u))).toEqual([]);
  expect(seen).toEqual([]);
  await context.close();
});

test('long names in en, si and ta at 1280 and 1440', async ({ browser, request }) => {
  for (const lang of ['en', 'si', 'ta']) {
    for (const width of [1280, 1440]) {
      const { context, page, seen } = await signedIn(browser, request, f.BOSS, lang, width);
      const t = f.texts('shell', lang);
      await box(page).fill('Wickramasinghearachchige');
      await expect(page.getByRole('option')).toHaveCount(3);
      for (const name of [t.nav.applications, t.nav.petRegistry, t.nav.owners])
        await expect(group(page, name)).toBeVisible();
      await page.screenshot({ path: `${out}/long-${width}-${lang}.png` });
      const fit = await page.evaluate(() => {
        const list = document.querySelector('[role=listbox]')!;
        const panel = list.parentElement!;
        const r = panel.getBoundingClientRect();
        const clipped = [...panel.querySelectorAll('[role=option] *')].filter((el) => {
          const c = el.getBoundingClientRect();
          return c.right > r.right + 1 || c.left < r.left - 1;
        }).length;
        const d = document.documentElement;
        return {
          inside: r.left >= 0 && r.right <= d.clientWidth && r.bottom <= d.clientHeight,
          inner: panel.scrollWidth - panel.clientWidth,
          page: d.scrollWidth - d.clientWidth,
          clipped,
        };
      });
      expect.soft(fit, `${lang} ${width}`).toEqual({ inside: true, inner: 0, page: 0, clipped: 0 });
      await box(page).fill('zzzz-none');
      await expect(page.getByRole('status')).toHaveText(t.search.noResults);
      expect(seen).toEqual([]);
      await context.close();
    }
  }
});

test('the box is hidden below 1280', async ({ browser, request }) => {
  for (const width of [1279, 390]) {
    const { context, page } = await signedIn(browser, request, f.BOSS, 'en', width);
    await expect(box(page)).toBeHidden();
    await context.close();
  }
});

test('read only against the running dev stack', async ({ browser, request }) => {
  const session = await adminLogin(request);
  const user = { id: session.admin.id, type: 'admin', role: session.admin.role };
  const { context, page, seen } = await open(browser, adminUrl, storage(session, user, 'en'));
  await page.goto('/');
  await search(page, 'test');
  await expect(page.getByRole('option').first()).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(seen).toEqual([]);
  await context.close();
});

test('Enter that commits an input-method composition does not open a result', async ({
  browser,
  request,
}) => {
  const { context, page } = await signedIn(browser, request);
  await search(page, 'Qa');
  await expect(page.getByRole('option')).toHaveCount(15);
  await box(page).dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/5174\/$/);
  await context.close();
});

test('loading and no results are announced by one always mounted status line', async ({
  browser,
  request,
}) => {
  const { context, page } = await signedIn(browser, request);
  const status = page.getByRole('status');
  await expect(status).toHaveCount(1);
  await expect(status).toHaveText('');
  await status.evaluate((node) => {
    const said: string[] = [];
    Object.assign(window, { said, node });
    new MutationObserver(() => said.push(node.textContent ?? '')).observe(node, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  await search(page, 'nothing-like-this');
  await expect(status).toHaveText(en.search.noResults);
  const seen = await page.evaluate(() => {
    const w = window as unknown as { said: string[]; node: Element };
    return { said: w.said, same: w.node === document.querySelector('[role=status]') };
  });
  expect(seen).toEqual({ said: [en.search.loading, en.search.noResults], same: true });
  // one copy for screen readers: the visible one in the panel is hidden from them
  await expect(page.locator('p[aria-hidden=true]', { hasText: en.search.noResults })).toBeVisible();
  await box(page).press('Escape');
  await expect(status).toHaveText('');
  await context.close();
});
