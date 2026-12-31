import type { Page } from '@playwright/test';

/** A fixed list in place of the API (recipients and read state are covered by the f7 specs). */
export const fixture = async (page: Page, routes: string[]) => {
  let read = false;
  const headers = { 'access-control-allow-origin': '*' };
  const data = () =>
    routes.map((route, i) => ({
      id: `n${i}`,
      type: route === '/assign' ? 'ASSIGNMENT_NEEDED' : 'APPLICATION_SUBMITTED',
      createdAt: new Date().toISOString(),
      read,
      application: route === '/pets' ? null : { id: `app${i}`, number: `PL-APP-2026-0000${i}` },
      pet: { id: `pet${i}`, name: 'Qa Biscuit' },
      expiresAt: null,
    }));
  await page.route(/3000\/api\/v1\/(client|admin)\/notifications/, async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fallback();
    if (r.request().url().endsWith('read-all')) read = true;
    if (r.request().method() === 'POST') return r.fulfill({ status: 204, headers });
    const total = routes.length;
    return r.fulfill({
      headers,
      json: { data: data(), total, unread: read ? 0 : total, page: 1, limit: 50 },
    });
  });
};
