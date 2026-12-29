import { test, expect } from '@playwright/test';
import { adminUrl, clientUrl, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { t } from './f4-review.texts';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');

const size = { width: 1280, height: 720 };

test('walkthrough (video)', async ({ browser, request }) => {
  test.setTimeout(150_000);
  const a = t('admin', 'en');
  const c = t('client', 'en');
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const made = await r.apply(request, owner, { name: 'Qa Milo' });
  const context = await browser.newContext({
    viewport: size,
    recordVideo: { dir: `${r.out}/raw`, size },
  });
  await context.addInitScript(
    ({ adminPort, admin, client }) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const items = location.port === adminPort ? admin : client;
      for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v as string);
    },
    {
      adminPort: new URL(adminUrl).port,
      admin: storage(officer, officer.admin, 'en'),
      client: storage(owner, { id: '', type: 'client' }, 'en'),
    },
  );
  const page = await context.newPage();
  // pauses only so a person can follow the video
  const pause = () => page.waitForTimeout(1600);

  await page.goto(`${adminUrl}/applications`);
  await page.getByPlaceholder(a.searchPlaceholder).fill(made.number);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await pause();
  await page.locator('tbody a').click();
  await expect(page.getByRole('button', { name: a.decision.approve })).toBeVisible();
  await pause();
  await page.getByRole('link', { name: a.decision.requestInfo }).click();
  await page.getByLabel(a.documents.STERILISATION_PROOF).check();
  await page.getByRole('button', { name: a.request.addQuestion }).click();
  await page.locator('li input').fill('Was the pet imported or locally born?');
  await pause();
  await page.getByRole('button', { name: a.request.send }).click();
  await expect(page.getByText(a.infoRequested).first()).toBeVisible();
  await pause();

  await page.goto(`${clientUrl}/pets/${made.pet.id}`);
  await expect(page.getByRole('link', { name: c.respond })).toBeVisible();
  await pause();
  await page.getByRole('link', { name: c.respond }).click();
  await pause();
  await page
    .getByLabel(c.documents.STERILISATION_PROOF, { exact: true })
    .setInputFiles(h.part('vet-certificate.pdf', 'application/pdf', h.pdf()));
  await page.locator('textarea').fill('Locally born');
  await pause();
  await page.getByRole('button', { name: c.submit }).click();
  await expect(page.getByText(c.sent)).toBeVisible();
  await pause();

  await page.goto(`${adminUrl}/applications/${made.id}`);
  await expect(page.getByText('Locally born', { exact: true })).toBeVisible();
  await page.getByText('Locally born', { exact: true }).scrollIntoViewIfNeeded();
  await pause();
  await page.getByRole('button', { name: a.decision.approve }).click();
  await pause();
  await page.getByRole('button', { name: a.approve.confirm, exact: true }).click();
  await expect(page.getByText(/PL-LIC-/)).toBeVisible();
  await pause();

  await page.goto(`${clientUrl}/pets/${made.pet.id}`);
  await expect(page.getByText(/PL-LIC-/)).toBeVisible();
  await pause();
  for (const lang of ['si', 'ta']) {
    await page.evaluate((l) => localStorage.setItem('petlanka_lang', l), lang);
    await page.goto(`${clientUrl}/applications/${made.id}`);
    await expect(page.getByText(t('client', lang).approvedText)).toBeVisible();
    await pause();
  }
  const video = page.video()!;
  await context.close();
  await video.saveAs(`${r.out}/video.webm`);
  await video.delete();
});
