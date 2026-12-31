import { expect, test, type Page } from '@playwright/test';
import { adminUrl, storage } from '../client/f2-pets.helpers';
import { box, en, f, group, out, scratch, search } from './search.helpers';

scratch();

test('walkthrough video', async ({ browser, request }) => {
  const size = { width: 1440, height: 900 };
  const context = await browser.newContext({
    viewport: size,
    baseURL: adminUrl,
    recordVideo: { dir: out, size },
  });
  const session = await f.login(request);
  const user = { id: session.admin.id, type: 'admin', role: session.admin.role };
  await context.addInitScript(
    (entries) => {
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
    },
    storage(session, user, 'en'),
  );
  await f.toScratch(context);
  const page: Page = await context.newPage();
  const pause = () => page.waitForTimeout(1200);
  await page.goto('/');
  await box(page).pressSequentially('Qa', { delay: 150 });
  await expect(page.getByRole('option')).toHaveCount(15);
  await pause();
  for (let i = 0; i < 2; i += 1) await box(page).press('ArrowDown');
  await pause();
  await box(page).press('Enter');
  await expect(page).toHaveURL(/\/applications\//);
  await pause();
  await search(page, 'Qa Pet 3');
  await pause();
  await group(page, en.nav.petRegistry).getByRole('option').click();
  await expect(page).toHaveURL(/\/pets\/qp3$/);
  await pause();
  await search(page, '200000000001');
  await pause();
  await group(page, en.nav.owners).getByRole('option').click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await pause();
  await page.getByRole('link', { name: en.nav.dashboard }).first().click();
  await pause();
  await page.goBack();
  await expect(page.getByPlaceholder(f.texts('owners').filters.searchPlaceholder)).toHaveValue('');
  await pause();
  await search(page, 'nothing-like-this');
  await pause();
  await box(page).press('Escape');
  const video = page.video()!;
  await context.close();
  await video.saveAs(`${out}/video.webm`);
  await video.delete();
});
