import { test, expect, type Page } from '@playwright/test';
import { clientUrl, open, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as ui from './f3-apply.ui';

test.skip(!process.env['QA_F3'], 'needs the docker compose stack; set QA_F3=1');

const client = { id: '', type: 'client' };
const t = ui.texts('en');

/** Text drawn outside its card, and sideways scrolling of the page body. */
const spills = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('main')!;
    const found: string[] = [];
    if (main.scrollWidth - main.clientWidth > 1)
      found.push(`main scrolls ${main.scrollWidth - main.clientWidth}px`);
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const card = node.parentElement!.closest('.rounded-2xl');
      if (!card || !node.textContent!.trim() || node.parentElement!.closest('.sr-only')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = card.getBoundingClientRect();
      if ([...range.getClientRects()].some((r) => r.right > box.right + 1 || r.left < box.left - 1))
        found.push(`outside card: ${node.textContent!.slice(0, 30)}`);
    }
    return found;
  });

test('defect 6: longest unbroken name and breed stay on screen', async ({ browser, request }) => {
  test.setTimeout(240_000);
  const tokens = await h.newClient(request);
  const made = await (
    await h.submit(request, tokens, {
      ...h.fields({ name: 'W'.repeat(50), breed: 'M'.repeat(60) }),
      vaccination: h.vaccination(),
    })
  ).json();
  for (const lang of ['en', 'si', 'ta'])
    for (const width of [320, 390, 768, 1024, 1440]) {
      const { context, page } = await open(browser, clientUrl, storage(tokens, client, lang), {
        width,
        height: 844,
      });
      for (const [name, path] of [
        ['home', '/home'],
        ['pets', '/pets'],
        ['detail', `/pets/${made.pet.id}`],
      ] as const) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        await expect(page.getByText('W'.repeat(50)).first()).toBeAttached();
        expect.soft(await spills(page), `${name} ${lang} ${width}`).toEqual([]);
        if (lang === 'en' && width === 390)
          await page.screenshot({ path: `${h.out}/fix6-${name}-390.png`, fullPage: true });
      }
      // the apply flow with the same values: documents card, order summary, success
      await page.goto('/apply');
      await ui.fillStep1(page, lang, h.chip(), 'W'.repeat(50));
      await page.getByLabel(ui.texts(lang).pet.breed).fill('M'.repeat(60));
      expect.soft(await spills(page), `step1 ${lang} ${width}`).toEqual([]);
      await ui.next(page);
      await ui.attach(page, ui.texts(lang).documents.vaccination, ui.INPUT.record);
      expect.soft(await spills(page), `step2 ${lang} ${width}`).toEqual([]);
      if (width === 390 || width === 1440) {
        await ui.pay(page, lang);
        await expect(
          page.getByRole('heading', { name: ui.texts(lang).success.heading }),
        ).toBeVisible();
        expect.soft(await spills(page), `success ${lang} ${width}`).toEqual([]);
      }
      await context.close();
    }
});

for (const width of [390, 1440]) {
  test(`defect 7: step 2 only shows what Continue accepted, at ${width}`, async ({
    browser,
    request,
  }) => {
    const tokens = await h.newClient(request);
    const size = { width, height: 844 };
    const { context, page } = await open(browser, clientUrl, storage(tokens, client, 'en'), size);
    const step1 = page.getByRole('heading', { name: t.steps['1'].title });
    const step2 = page.getByRole('heading', { name: t.steps['2'].title });
    const name = page.getByLabel(t.pet.name);
    const back = page.getByRole('button', { name: t.back });

    // (a) direct link to step 2
    await page.goto('/home');
    await page.goto('/apply?step=2');
    await expect(step1).toBeVisible();
    await expect(page).toHaveURL(/\/apply$/);
    await ui.fillStep1(page, 'en', h.chip(), '  Spaced  ');
    await ui.next(page);
    await expect(step2).toBeVisible(); // padded values must not bounce back to step 1
    await back.click();
    await expect(step1).toBeVisible();
    await expect(name).toHaveValue(/Spaced/);

    // (b) Back, edit, Forward: the old values must not be submittable
    await ui.next(page);
    await page.goBack();
    await name.fill('After');
    await page.goForward();
    await expect(step1).toBeVisible();
    await expect(name).toHaveValue('After');
    await expect(page).toHaveURL(/\/apply$/);
    await page.screenshot({
      path: `${h.out}/fix7-forward-after-edit-${width}.png`,
      fullPage: true,
    });
    // an edit that makes the form invalid cannot reach step 2 either
    await ui.next(page);
    await page.goBack();
    await name.fill('');
    await page.goForward();
    await expect(step1).toBeVisible();
    await name.fill('Final');
    await ui.next(page);
    await ui.attach(page, t.documents.vaccination, ui.INPUT.record);

    // reload on step 2 lands on step 1, and the history is still usable
    await page.reload();
    await expect(step1).toBeVisible();
    await expect(page).toHaveURL(/\/apply$/);
    await ui.fillStep1(page, 'en', h.chip(), 'Final');
    await ui.next(page);
    await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
    const sent = page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/client/applications'),
    );
    await ui.pay(page, 'en');
    expect((await (await sent).json()).pet.name).toBe('Final');
    await expect(page.getByRole('heading', { name: t.success.heading })).toBeVisible();
    await context.close();
  });
}
