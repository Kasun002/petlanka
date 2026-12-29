import { test, expect } from '@playwright/test';
import * as f from './f5-assign.helpers';
import * as u from './f5-assign-ui.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
f.ownSubmitBudget();
test.afterAll(async ({ request }) => f.cleanUp(request));

test('long names, widths, three languages', async ({ browser, request }) => {
  test.setTimeout(240_000);
  const long = await f.staff(request, 'SUPER_ADMIN', `Qa${'w'.repeat(58)}`);
  const { list } = await f.applications(request, 1);
  await f.assign(request, long, [[list[0]!.id, long.id, null]]);
  const report: string[] = [];
  for (const lang of ['en', 'si', 'ta']) {
    const t = u.texts('users', lang);
    const a = u.texts('assign', lang);
    const { page, seen, context } = await u.as(browser, request, long, lang);
    const check = async (name: string, width: number) => {
      await page.waitForLoadState('networkidle');
      const extra = await u.overflow(page);
      const hidden = await page.evaluate(() => {
        const table = document.querySelector('table')?.parentElement;
        const dialog = document.querySelector('[role=dialog]');
        return [table, dialog].map((e) => (e ? e.scrollWidth - e.clientWidth : 0));
      });
      report.push(
        `${lang} ${name} ${width}: page ${extra}, table ${hidden[0]}, dialog ${hidden[1]}`,
      );
      expect.soft(extra, `page overflow ${lang} ${name} ${width}`).toBe(0);
      expect.soft(hidden, `inner overflow ${lang} ${name} ${width}`).toEqual([0, 0]);
      await u.shot(page, `${lang}-${name}-${width}`);
    };
    for (const width of [390, 768, 1024, 1279, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/users');
      await page.getByPlaceholder(t.filters.searchPlaceholder).fill(long.email);
      await expect(page.locator('tbody tr')).toHaveCount(1);
      await check('users', width);
      await page.goto('/assign');
      await expect(page.getByText(a.workload.title)).toBeVisible();
      await expect(page.locator('button[aria-pressed]').first()).toBeVisible();
      await check('assign', width);
    }
    for (const width of [390, 768]) {
      await page.setViewportSize({ width, height: 900 });
      await page
        .locator('li', { has: page.locator('input[type=checkbox]') })
        .first()
        .getByRole('button')
        .click();
      await check('assign-modal', width);
      await page.keyboard.press('Escape');
      await page.goto('/users');
      await page.getByRole('button', { name: t.addUser }).click();
      await check('user-modal', width);
      await page.keyboard.press('Escape');
      await page.goto('/assign');
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /Qaw{10}/ }).click();
    await check('assign-reassign', 1440);
    report.push(`${lang} problems: ${seen.join('; ') || 'none'}`);
    await context.close();
  }
  console.log(report.join('\n'));
});
