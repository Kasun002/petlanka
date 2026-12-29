import { test, expect } from '@playwright/test';
import { clientUrl, open, overflow, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as ui from './f3-apply.ui';

test.skip(!process.env['QA_F3'], 'needs the docker compose stack; set QA_F3=1');

for (const lang of ['en', 'si', 'ta']) {
  test(`layouts in ${lang} at 320, 390, 768, 1024 and 1440`, async ({ browser, request }) => {
    test.setTimeout(150_000);
    const t = ui.texts(lang);
    const tokens = await h.newClient(request);
    const problems: string[] = [];
    for (const width of [320, 390, 768, 1024, 1440]) {
      const size = { width, height: width < 768 ? 844 : 900 };
      const { context, page, seen } = await open(
        browser,
        clientUrl,
        storage(tokens, { id: '', type: 'client' }, lang),
        size,
      );
      const check = async (name: string) => {
        await page.waitForLoadState('networkidle');
        const extra = await overflow(page);
        if (extra > 0) problems.push(`${name} ${width}: overflow ${extra}px`);
        // text clipped or spilling out of its own box
        const spill = await page.evaluate(() =>
          [
            ...document.querySelectorAll<HTMLElement>(
              'header a, header button, nav a, button, label span, dt, dd, legend',
            ),
          ]
            .filter(
              (e) =>
                e.offsetWidth > 2 &&
                e.scrollWidth - e.clientWidth > 1 &&
                getComputedStyle(e).display !== 'inline',
            )
            .map((e) => e.innerText.slice(0, 40)),
        );
        if (spill.length) problems.push(`${name} ${width}: spills ${JSON.stringify(spill)}`);
        if (
          /\b(pet|errors|summary|success|documents|licence)\.[a-zA-Z]/.test(
            await page.locator('body').innerText(),
          )
        )
          problems.push(`${name} ${width}: raw i18n key`);
        if (width !== 320 && width !== 1024)
          await page.screenshot({
            path: `${h.out}/l-${lang}-${width}-${name}.png`,
            fullPage: true,
          });
      };
      await page.goto('/apply');
      await ui.next(page);
      await check('step1-errors');
      await ui.fillStep1(page, lang, h.chip());
      await check('step1');
      await ui.next(page);
      await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
      await check('step2');
      await ui.pay(page, lang);
      await expect(page.getByRole('heading', { name: t.success.heading })).toBeVisible();
      await check('success');
      await page.goto('/pets');
      await page
        .getByRole('link', { name: /Biscuit/ })
        .first()
        .click();
      await expect(page.getByText(/PL-APP-/)).toBeVisible();
      await check('history');
      expect.soft(seen, `${lang} ${width}`).toEqual([]);
      await context.close();
    }
    console.log(lang, problems.join('\n') || 'no layout problems');
    expect.soft(problems).toEqual([]);
  });
}
