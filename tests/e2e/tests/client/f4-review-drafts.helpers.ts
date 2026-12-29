import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { ADMIN, bearer } from './f2-pets.helpers';
import { otpFor } from './f1-profile.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { t } from './f4-review.texts';

export const c = t('client', 'en');
export const a = t('admin', 'en');

/** Route change inside the running app. A page.goto would reload and empty the drafts anyway. */
export const go = (page: Page, path: string) =>
  page.evaluate((to) => {
    history.pushState({}, '', to);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);
export const mark = (page: Page) => page.evaluate(() => Object.assign(window, { sameDoc: true }));
export const sameDocument = async (page: Page) =>
  expect(await page.evaluate(() => 'sameDoc' in window), 'no reload in between').toBe(true);

/** A client with a known phone number and one application waiting for information. */
export const waiting = async (request: APIRequestContext) => {
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const me = await (await request.get(`${h.api}/client/me`, bearer(owner))).json();
  const made = await r.apply(request, owner);
  const requestId = await r.ask(request, officer, made.id, {
    ...r.INFO,
    questions: ['First question?', 'Second question?'],
  });
  return { officer, owner, phone: me.phone as string, made, requestId };
};

export const clientSignIn = async (page: Page, phone: string) => {
  await expect(page).toHaveURL(/:5173\/(login)?$/);
  await go(page, '/login');
  await page.locator('input[type=tel]').fill(phone.replace('+94', ''));
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/login\/verify/);
  const code = await otpFor(phone);
  for (const [i, d] of [...code].entries()) await page.getByRole('textbox').nth(i).fill(d);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/home$/);
};

export const clientLogout = async (page: Page) => {
  await go(page, '/profile');
  await page.getByRole('button', { name: 'Log Out' }).click();
  await expect(page).toHaveURL(/:5173\/$/);
};

export const adminSignIn = async (page: Page) => {
  await expect(page).toHaveURL(/\/login$/);
  await page.locator('input[type=email]').fill(ADMIN.email);
  await page.locator('input[type=password]').fill(ADMIN.password);
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(/:5174\/$/);
};

/** Both tokens dead; the next request ends the session inside the app. */
export const killSession = (page: Page) =>
  page.evaluate(() => {
    localStorage.setItem('accessToken', 'expired.test.token');
    localStorage.setItem('refreshToken', 'revoked.test.token');
  });

export const proof = () => h.part('vet-proof.pdf', 'application/pdf', h.pdf(321));
export const answers = (page: Page) => page.locator('textarea');
export const fileInput = (page: Page) =>
  page.getByLabel(c.documents.STERILISATION_PROOF, { exact: true });

export const fillResponse = async (page: Page) => {
  await answers(page).nth(0).fill('Draft one');
  await answers(page).nth(1).fill('Draft two\nwith a line');
  await fileInput(page).setInputFiles(proof());
};
export const expectResponse = async (page: Page) => {
  await expect(answers(page).nth(0)).toHaveValue('Draft one');
  await expect(answers(page).nth(1)).toHaveValue('Draft two\nwith a line');
  await expect(page.getByText('vet-proof.pdf')).toBeVisible();
};
export const expectEmptyResponse = async (page: Page) => {
  await expect(answers(page)).toHaveCount(2);
  for (const i of [0, 1]) await expect(answers(page).nth(i)).toHaveValue('');
  await expect(page.getByText('vet-proof.pdf')).toHaveCount(0);
};
