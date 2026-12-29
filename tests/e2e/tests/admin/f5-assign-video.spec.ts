import { test, expect, type Page } from '@playwright/test';
import * as f from './f5-assign.helpers';
import * as u from './f5-assign-ui.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
f.ownSubmitBudget();

const size = { width: 1280, height: 720 };
const en = u.texts('users');
const as = u.texts('assign');
const apps = u.texts('apps');

test('walkthrough (video)', async ({ browser, request }) => {
  test.setTimeout(120_000);
  const boss = await f.seed(request);
  const email = `f5qa.${f.run}.video@test.lk`;
  const { list } = await f.applications(request, 1);
  const made = list[0]!;
  const context = await browser.newContext({
    viewport: size,
    baseURL: u.adminUrl,
    recordVideo: { dir: `${f.out}/raw`, size },
  });
  const page = await context.newPage();
  // pauses only so a person can follow the video
  const pause = () => page.waitForTimeout(1400);
  const become = async (email: string, password: string, path: string, lang = 'en') => {
    const s = await (await f.login(request, email, password)).json();
    await page.goto('/login');
    await page.evaluate(
      ([s, lang]) => {
        const { id, role, firstName, lastName } = s.admin;
        localStorage.setItem('accessToken', s.accessToken);
        localStorage.setItem('refreshToken', s.refreshToken);
        localStorage.setItem('user', JSON.stringify({ id, role, type: 'admin' }));
        localStorage.setItem('adminDisplayName', `${firstName} ${lastName}`);
        localStorage.setItem('petlanka_lang', lang);
      },
      [s, lang] as const,
    );
    await page.goto(path);
  };
  // the one-time password is never readable in the recording
  await context.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = '[role=dialog] code { filter: blur(7px) }';
      document.head.append(style);
    });
  });
  const dialog = (p: Page) => p.getByRole('dialog');

  await become(u.BOSS.email, u.BOSS.password, '/users');
  await pause();
  await page.getByRole('button', { name: en.addUser }).click();
  await dialog(page).getByLabel(en.form.firstName).fill('Qa');
  await dialog(page).getByLabel(en.form.lastName).fill('Video Reviewer');
  await dialog(page).getByLabel(en.form.email).fill(email);
  await dialog(page).getByLabel(en.form.role).selectOption('MODERATOR');
  await pause();
  await dialog(page).getByRole('button', { name: en.form.save }).click();
  await expect(dialog(page).locator('code')).toBeVisible();
  const password = (await dialog(page).locator('code').textContent())!;
  await pause();
  await dialog(page).getByRole('button', { name: en.password.done }).click();

  await page.getByRole('link', { name: /Assign Requests/ }).click();
  await page
    .getByRole('button', { name: as.assignLabel.replace('{{number}}', made.number) })
    .click();
  const found = await (await request.get(`${f.users}?search=${email}`, f.bearer(boss))).json();
  const reviewer = found.data[0].id as string;
  await dialog(page).getByLabel(as.modal.selectReviewer).selectOption(reviewer);
  await pause();
  await dialog(page).getByRole('button', { name: as.modal.confirm }).click();
  await expect(dialog(page)).toHaveCount(0);
  await pause();

  await become(email, password, '/applications');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await pause();
  await page.locator('tbody a').click();
  await pause();
  await page.getByRole('button', { name: apps.decision.approve }).click();
  await page.getByRole('button', { name: apps.approve.confirm, exact: true }).click();
  await expect(page.getByText(/PL-LIC-/)).toBeVisible();
  await pause();
  await request.post(`${f.users}/${reviewer}/deactivate`, f.bearer(boss));
  await page.getByRole('link', { name: 'Pet Registry' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await pause();

  for (const lang of ['si', 'ta']) {
    await become(u.BOSS.email, u.BOSS.password, '/users', lang);
    await expect(page.getByRole('button', { name: u.texts('users', lang).addUser })).toBeVisible();
    await pause();
    await page.goto('/assign');
    await expect(page.getByText(u.texts('assign', lang).workload.title)).toBeVisible();
    await pause();
  }
  const video = page.video()!;
  await context.close();
  await video.saveAs(`${f.out}/video.webm`);
  await video.delete();
});
