import { readFileSync } from 'node:fs';
import type { APIRequestContext, Browser, Page } from '@playwright/test';
import { adminUrl, open, overflow, storage } from '../client/f2-pets.helpers';
import * as f from './f5-assign.helpers';

export { adminUrl, overflow };

export const texts = (ns: 'users' | 'assign' | 'apps' | 'auth', lang = 'en') =>
  JSON.parse(readFileSync(`${f.root}/apps/admin/src/i18n/locales/${lang}/${ns}.json`, 'utf8'));

/** A browser signed in as `who`; also collects console errors and failed API calls. */
export const as = async (
  browser: Browser,
  request: APIRequestContext,
  who: { email: string; password: string },
  lang = 'en',
  size = { width: 1440, height: 900 },
) => {
  const session = await (await f.login(request, who.email, who.password)).json();
  const { firstName, lastName, id, role } = session.admin;
  const context = await open(
    browser,
    adminUrl,
    {
      ...storage(session, { id, type: 'admin', role }, lang),
      adminDisplayName: `${firstName} ${lastName}`,
    },
    size,
  );
  context.page.on('response', (res) => {
    if (res.status() >= 400) context.seen.push(`${res.status()} ${new URL(res.url()).pathname}`);
  });
  return context;
};

export const BOSS = { email: 'admin@petlanka.lk', password: 'changeme123!' };

/** Screenshot with any one-time password blurred. */
export const shot = async (page: Page, name: string) => {
  await page.waitForLoadState('networkidle');
  await page.addStyleTag({ content: '[role=dialog] code { filter: blur(7px) }' });
  await page.screenshot({ path: `${f.out}/${name}.png`, fullPage: true });
};
