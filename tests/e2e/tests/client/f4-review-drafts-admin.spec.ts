import { test, expect, type Page } from '@playwright/test';
import { adminUrl, bearer, open, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import * as d from './f4-review-drafts.helpers';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');

const message = (page: Page) => page.locator('form textarea');
const questions = (page: Page) => page.locator('li input');
const send = (page: Page) => page.getByRole('button', { name: d.a.request.send });

const fill = async (page: Page) => {
  await page.getByLabel(d.a.documents.ADDRESS_PROOF).check();
  await page.getByLabel(d.a.documents.PET_PHOTO).check();
  await page.getByLabel(d.a.documents.PET_PHOTO).uncheck();
  for (const [i, text] of ['Keep one?', 'Remove me?', 'Keep two?'].entries()) {
    await page.getByRole('button', { name: d.a.request.addQuestion }).click();
    await questions(page).nth(i).fill(text);
  }
  await page
    .getByRole('button', { name: d.a.request.removeQuestion.replace('{{number}}', '2') })
    .click();
  await message(page).fill('My own made-up message');
  await page.getByText(d.a.request.days_other.replace('{{count}}', '14')).click();
};
const expectFilled = async (page: Page) => {
  await expect(page.getByLabel(d.a.documents.ADDRESS_PROOF)).toBeChecked();
  await expect(page.getByLabel(d.a.documents.PET_PHOTO)).not.toBeChecked();
  await expect(questions(page)).toHaveCount(2);
  await expect(questions(page).nth(0)).toHaveValue('Keep one?');
  await expect(questions(page).nth(1)).toHaveValue('Keep two?');
  await expect(message(page)).toHaveValue('My own made-up message');
  await expect(page.locator('input[type=radio][value="14"]')).toBeChecked();
};
const expectFresh = async (page: Page) => {
  await expect(send(page)).toBeVisible();
  await expect(page.getByLabel(d.a.documents.ADDRESS_PROOF)).not.toBeChecked();
  await expect(questions(page)).toHaveCount(0);
  await expect(message(page)).not.toHaveValue('My own made-up message');
  await expect(page.locator('input[type=radio][value="7"]')).toBeChecked();
};

test('admin draft: Back, Forward, in-page back, Cancel, send, newer request', async ({
  browser,
  request,
}) => {
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const made = await r.apply(request, owner);
  const other = await r.apply(request, owner);
  const { context, page, seen } = await open(
    browser,
    adminUrl,
    storage(officer, officer.admin, 'en'),
  );
  const review = `/applications/${made.id}`;
  const form = `${review}/request-info`;
  const enter = () => page.getByRole('link', { name: d.a.decision.requestInfo }).click();
  await page.goto(review);
  await d.mark(page);
  await enter();
  await fill(page);
  await page.goBack();
  await expect(page.getByRole('button', { name: d.a.decision.approve })).toBeVisible();
  await page.goForward();
  await expectFilled(page);
  await page.getByRole('link', { name: d.a.back, exact: true }).click();
  await enter();
  await expectFilled(page);
  await page.screenshot({ path: `${r.out}/draft-admin-restored-1440.png`, fullPage: true });
  await d.go(page, `/applications/${other.id}/request-info`);
  await expectFresh(page);
  await page.evaluate(() => localStorage.setItem('accessToken', 'expired.test.token'));
  await d.go(page, '/applications');
  await page.waitForLoadState('networkidle');
  await d.go(page, form);
  await expectFilled(page);

  await page.getByRole('link', { name: d.a.cancel }).click();
  await enter();
  await expectFresh(page);

  // a draft, then somebody else's request and its answer
  await fill(page);
  await d.go(page, '/applications');
  const id = await r.ask(request, officer, made.id);
  expect((await r.respond(request, owner, made.id, id)).status()).toBe(200);
  await d.go(page, form);
  await expectFresh(page);

  // what was restored is what gets sent, and sending clears it
  await fill(page);
  await page.goBack();
  await page.goForward();
  await expectFilled(page);
  await send(page).click();
  await expect(page).toHaveURL(new RegExp(`${review}$`));
  const sent = (await r.read(request, officer, made.id)).infoRequests[0];
  expect(sent).toMatchObject({
    documents: ['ADDRESS_PROOF'],
    questions: ['Keep one?', 'Keep two?'],
    message: 'My own made-up message',
  });
  const full = await (await request.get(r.mine(made.id), bearer(owner))).json();
  expect(Math.round((Date.parse(full.infoRequests[0].respondBy) - Date.now()) / 86_400_000)).toBe(
    14,
  );
  await d.go(page, form);
  await expect(page).toHaveURL(new RegExp(`${review}$`));
  await d.sameDocument(page);
  expect.soft(seen.filter((x) => !x.includes('status of 401'))).toEqual([]);
  await context.close();
});

test('admin draft is gone after logout, expiry and another tab', async ({ browser, request }) => {
  test.setTimeout(120_000);
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const made = await r.apply(request, owner);
  const { context, page } = await open(browser, adminUrl, storage(officer, officer.admin, 'en'));
  const form = `/applications/${made.id}/request-info`;
  const draft = async () => {
    await d.go(page, form);
    await fill(page);
    await d.go(page, '/applications');
  };
  const gone = async () => {
    await d.go(page, form);
    await expectFresh(page);
    await d.sameDocument(page);
  };
  const logout = async (p: Page) => {
    await p.getByRole('button', { name: 'Log out' }).click();
    await expect(p).toHaveURL(/\/login$/);
  };
  await page.goto('/applications');
  await d.mark(page);

  await draft();
  await logout(page);
  await d.adminSignIn(page);
  await gone();

  await draft();
  await d.killSession(page);
  await d.go(page, '/pets');
  await d.adminSignIn(page);
  await gone();

  await draft();
  const second = await context.newPage();
  await second.goto('/applications');
  await logout(second);
  await d.adminSignIn(second);
  await gone();
  await context.close();
});
