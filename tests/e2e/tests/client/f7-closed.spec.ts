import { expect, test } from '@playwright/test';
import { clientUrl } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import { asClient, en, fits, snap } from './f7-ui.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');

test('closed district at every width and language', async ({ browser, request }) => {
  test.setTimeout(180_000);
  const owner = await h.newClient(request);
  for (const lang of ['en', 'si', 'ta'])
    for (const width of [320, 390, 768, 1024, 1440]) {
      const { context, page, seen } = await asClient(browser, owner, lang, width);
      await page.route(/client\/settings/, async (r) => {
        if (r.request().method() === 'OPTIONS') return r.fallback();
        const res = await r.fetch();
        return r.fulfill({ response: res, json: { ...(await res.json()), districts: ['Kandy'] } });
      });
      await page.goto(clientUrl + '/apply');
      const title = en('client', 'apply', lang).closed.title;
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      await fits(page, `closed ${width} ${lang}`);
      await snap(page, `apply-closed-${width}-${lang}`);
      expect.soft(seen).toEqual([]);
      await context.close();
    }
});
