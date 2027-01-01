import { execSync } from 'node:child_process';
import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { adminLogin, adminUrl, clientUrl, open, root, storage } from './f2-pets.helpers';
import { apply, ask, officer } from './f4-review.helpers';
import { newClient } from './f3-apply.helpers';

export const out = `${root}/qa-artifacts/responsive-sticky-headers`;

/** The API allows 200 requests per 15 minutes per IP; a restart resets the counter. */
export const resetLimit = () => {
  execSync('docker compose restart backend', { cwd: root, stdio: 'pipe' });
  execSync('docker compose up -d --no-deps --wait backend', { cwd: root, stdio: 'pipe' });
};

/** A made-up client with several applications, one waiting for a response. */
export const seedClient = async (request: APIRequestContext) => {
  const tokens = await newClient(request);
  const names = ['Qa Biscuit', 'Qa Pepper', 'Qa Maximiliana Longname', 'Qa Coco'];
  const made = [];
  for (const name of names) made.push(await apply(request, tokens, { name }));
  const boss = await officer(request);
  await ask(request, boss, made[0].id);
  return { tokens, app: made[1].id, respond: made[0].id, pet: made[0].pet.id };
};

export const asClient = (browser: Browser, s: Awaited<ReturnType<typeof seedClient>>, lang = 'en') =>
  open(browser, clientUrl, storage(s.tokens, { id: 'qa', type: 'client' }, lang), {
    width: 390,
    height: 844,
  });

export const asAdmin = async (browser: Browser, request: APIRequestContext, lang = 'en') => {
  const s = await adminLogin(request);
  const user = { id: s.admin.id, type: 'admin', role: s.admin.role };
  return open(browser, adminUrl, { ...storage(s, user, lang), adminDisplayName: 'Qa Admin' });
};

export const go = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading').first()).toBeVisible();
};

/** Page-level and element-level horizontal overflow. */
export const overflows = (page: Page) =>
  page.evaluate(() => {
    const clipped = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement)
        if (getComputedStyle(p).overflowX !== 'visible' && p !== document.body) return true;
      return false;
    };
    const wide = [...document.querySelectorAll('body *')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.right > innerWidth + 1 && !clipped(el) && !el.closest('aside');
      })
      .map((el) => `${el.tagName}.${String(el.className).slice(0, 50)}`);
    const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return extra > 0 || wide.length ? `extra=${extra} ${wide.slice(0, 3).join(' | ')}` : '';
  });

/** Scrolls with the mouse wheel and reports whether the visible header stayed at the top. */
export const scrollCheck = async (page: Page) => {
  const { width, height } = page.viewportSize()!;
  const find = () =>
    page.evaluate(() => {
      const el = [...document.querySelectorAll('header, .page-header')].find(
        (e) => e.getClientRects().length && getComputedStyle(e).position !== 'static',
      ) ?? [...document.querySelectorAll('header')].find((e) => e.getClientRects().length);
      const main = document.querySelector('main');
      return {
        top: el ? Math.round(el.getBoundingClientRect().top) : null,
        h: el ? Math.round(el.getBoundingClientRect().height) : 0,
        y: Math.round(scrollY + (main?.scrollTop ?? 0)),
      };
    });
  await page.mouse.move(width - 8, height / 2);
  await page.mouse.wheel(0, 5000);
  await page.waitForTimeout(250);
  return find();
};

/** Tabs through the page both ways and lists focused controls that something covers. */
export const covered = async (page: Page) => {
  const bad = new Set<string>();
  const count = await page.evaluate(
    () => document.querySelectorAll('a[href],button,input,select,textarea').length,
  );
  for (const key of ['Tab', 'Shift+Tab'])
    for (let i = 0; i < count + 2; i += 1) {
      await page.keyboard.press(key);
      const hit = await page.evaluate(() => {
        let el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return '';
        if (el.className.includes?.('sr-only')) el = el.parentElement!;
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const ys = [r.top + 2, r.bottom - 2];
        const hidden = ys.filter((y) => {
          const top = document.elementFromPoint(x, y);
          return !top || !(el!.contains(top) || top.contains(el!));
        });
        if (!hidden.length) return '';
        const over = document.elementFromPoint(x, hidden[0]);
        const label = el.getAttribute('aria-label') ?? el.textContent ?? el.getAttribute('name');
        return `${el.tagName} "${label?.trim().slice(0, 30) || el.getAttribute('name')}" top=${Math.round(r.top)} bottom=${Math.round(r.bottom)} under ${over?.tagName}.${String(over?.className).slice(0, 40)} (${hidden.length}/2 edges)`;
      });
      if (hit) bad.add(`${key}: ${hit}`);
    }
  return [...bad];
};
