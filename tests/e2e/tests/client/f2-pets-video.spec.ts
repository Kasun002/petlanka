import { renameSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { adminLogin, adminUrl, clientLogin, clientUrl, out, storage } from './f2-pets.helpers';
import { fixture } from './f2-bells.fixture';

test.skip(!process.env['QA_F2'], 'needs the docker compose stack; set QA_F2=1');

test('walkthrough (video)', async ({ browser, request }) => {
  test.setTimeout(90_000);
  const kasun = storage(await clientLogin(request, 'kasun'), { id: '', type: 'client' }, 'en');
  const session = await adminLogin(request);
  const staff = storage(session, { ...session.admin, type: 'admin' }, 'en');
  const size = { width: 1280, height: 800 };
  const context = await browser.newContext({
    viewport: size,
    recordVideo: { dir: `${out}/raw`, size },
  });
  await context.addInitScript(
    ([client, admin]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of Object.entries(location.port === '5174' ? admin! : client!))
        localStorage.setItem(k, v);
    },
    [kasun, staff],
  );
  const page: Page = await context.newPage();
  // the bells at the end walk a fixed list, so item positions never depend on dev data
  await fixture(page, ['/pets', '/applications', '/pets', '/applications', '/pets']);
  // pauses only so a person can follow the video
  const pause = () => page.waitForTimeout(1600);
  const go = async (url: string) => {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await pause();
  };

  await go(`${clientUrl}/home`);
  await go(`${clientUrl}/pets`);
  await page.getByRole('button', { name: 'Expiring soon' }).click();
  await pause();
  await page.getByRole('link', { name: /Rocky/ }).click();
  await pause();
  await go(`${clientUrl}/pets/seed-pet-00005`);
  await expect(page.getByText('Pet not found.')).toBeVisible();

  await go(`${adminUrl}/pets`);
  await page.getByRole('button', { name: '2', exact: true }).click();
  await pause();
  const search = page.getByRole('textbox', { name: /Search by pet/ });
  await search.pressSequentially('Silva', { delay: 120 });
  await pause();
  await page.getByRole('combobox', { name: 'Species' }).selectOption('Dog');
  await pause();
  // later runs add more "Silva" dogs, so narrow to the seeded one instead of relying on page 1
  await search.fill('Tiger');
  await page.getByRole('link', { name: 'Tiger', exact: true }).click();
  await pause();
  await page.evaluate(() => localStorage.setItem('accessToken', 'expired'));
  await go(`${adminUrl}/pets`);
  await expect(page.locator('tbody tr')).toHaveCount(10);
  await search.fill('zzzz');
  await expect(page.getByText('No pets found.')).toBeVisible();
  await pause();
  await search.fill('%');
  await expect(page.getByText('No pets found.')).toBeVisible();
  await pause();
  await page.evaluate(() => localStorage.setItem('petlanka_lang', 'si'));
  await go(`${adminUrl}/pets`);
  await go(`${clientUrl}/home`);
  await page.evaluate(() => localStorage.setItem('petlanka_lang', 'ta'));
  await go(`${clientUrl}/home`);
  // bells by mouse: open, mark all read, follow an item
  const bell = () => page.locator('header div.relative:visible > button').last();
  const panel = page.locator('div.shadow-xl:visible');
  for (const item of [1, 4]) {
    await bell().click();
    await pause();
    if (item === 1) await panel.locator('div.border-b button').click();
    await panel.locator('li > button').nth(item).click();
    await pause();
  }
  await page.evaluate(() => localStorage.setItem('petlanka_lang', 'en'));
  await go(`${adminUrl}/`);
  await bell().click();
  await pause();
  await panel.locator('li > button').nth(2).click();
  await expect(page).toHaveURL(/\/pets\/pet2$/);
  await pause();
  const video = page.video()!;
  await context.close();
  renameSync(await video.path(), `${out}/video.webm`);
});
