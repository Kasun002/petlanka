import { test, expect } from '@playwright/test';
import { clientUrl, MOBILE, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as ui from './f3-apply.ui';

test.skip(!process.env['QA_F3'], 'needs the docker compose stack; set QA_F3=1');

test('walkthrough (video)', async ({ browser, request }) => {
  test.setTimeout(120_000);
  const t = ui.texts('en');
  const tokens = storage(await h.newClient(request), { id: '', type: 'client' }, 'en');
  const context = await browser.newContext({
    viewport: MOBILE,
    recordVideo: { dir: `${h.out}/raw`, size: MOBILE },
  });
  await context.addInitScript((items) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
  }, tokens);
  const page = await context.newPage();
  // pauses only so a person can follow the video
  const pause = () => page.waitForTimeout(1500);
  const microchip = h.chip();
  await page.goto(`${clientUrl}/apply`);
  await pause();
  await ui.next(page);
  await pause();
  await ui.fillStep1(page, 'en', microchip);
  await ui.attach(page, t.photo.add.replace('{{name}}', 'Biscuit'), ui.INPUT.photo);
  await pause();
  await ui.next(page);
  await pause();
  await ui.attach(
    page,
    t.documents.vaccination,
    h.part('fake.pdf', 'application/pdf', Buffer.from('<html>')),
  );
  await ui.pay(page, 'en');
  await expect(page.getByRole('alert')).toHaveText(t.errors.fileContent);
  await pause();
  await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
  await pause();
  await ui.pay(page, 'en');
  await expect(page.getByRole('heading', { name: t.success.heading })).toBeVisible();
  await pause();
  await page.goto(`${clientUrl}/pets`);
  await pause();
  await page.getByRole('link', { name: /Biscuit/ }).click();
  await expect(page.getByText(/PL-APP-/)).toBeVisible();
  await page.getByText(/PL-APP-/).scrollIntoViewIfNeeded();
  await pause();
  await ui.toStep2(page, 'en', microchip);
  await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
  await ui.pay(page, 'en');
  await expect(page.getByRole('alert')).toHaveText(t.errors.microchip);
  await pause();
  for (const lang of ['si', 'ta']) {
    await page.evaluate((l) => localStorage.setItem('petlanka_lang', l), lang);
    await page.goto(`${clientUrl}/apply`);
    await pause();
  }
  const video = page.video()!;
  await context.close();
  await video.saveAs(`${h.out}/video.webm`);
  await video.delete();
});
