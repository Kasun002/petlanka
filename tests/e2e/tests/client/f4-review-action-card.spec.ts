import { test, expect } from '@playwright/test';
import { adminUrl, clientUrl, open, overflow, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { t } from './f4-review.texts';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');

test('a long pet name stays inside the "Action needed" card', async ({ browser, request }) => {
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const made = await r.apply(request, owner, { name: 'W'.repeat(50) });
  await r.ask(request, officer, made.id);
  const cli = await open(browser, clientUrl, storage(owner, { id: '', type: 'client' }, 'en'));
  await cli.page.goto(`/pets/${made.pet.id}`);
  const card = cli.page.locator('section', {
    has: cli.page.getByRole('link', { name: t('client', 'en').respond }),
  });
  await expect(card).toBeVisible();
  for (const width of [320, 390, 768, 820, 1024, 1440]) {
    await cli.page.setViewportSize({ width, height: 900 });
    await cli.page.waitForTimeout(200);
    const spill = await card.locator('p').evaluate((p) => p.scrollWidth - p.clientWidth);
    console.log(`action card ${width}: text spills ${spill}px, page ${await overflow(cli.page)}px`);
    expect.soft(spill, `card ${width}`).toBeLessThanOrEqual(1);
    if (width === 390 || width === 1440) {
      await card.scrollIntoViewIfNeeded();
      await cli.page.screenshot({ path: `${r.out}/action-card-${width}.png` });
    }
  }
  await cli.context.close();
});

test('a closed application reads correctly for the officer in si and ta', async ({
  browser,
  request,
}) => {
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const made = await r.apply(request, owner);
  await r.ask(request, officer, made.id);
  r.expire(made.id);
  for (const lang of ['en', 'si', 'ta']) {
    const adm = await open(browser, adminUrl, storage(officer, officer.admin, lang));
    await adm.page.goto(`/applications/${made.id}`);
    await expect(
      adm.page.getByRole('heading', { name: t('admin', lang).decision.title }),
    ).toBeVisible();
    await expect(adm.page.locator('main button[class*="FBE9E7"]')).toHaveCount(0);
    await adm.page.screenshot({ path: `${r.out}/${lang}-admin-closed.png`, fullPage: true });
    expect.soft(adm.seen).toEqual([]);
    await adm.context.close();
  }
});
