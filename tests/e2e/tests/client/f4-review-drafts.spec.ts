import { test, expect } from '@playwright/test';
import { bearer, clientUrl, MOBILE, open, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import * as d from './f4-review-drafts.helpers';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');

const session = { id: '', type: 'client' };

test('client draft: Back, Forward, in-page back, files, send, new request', async ({
  browser,
  request,
}) => {
  const w = await d.waiting(request);
  const other = await r.apply(request, w.owner);
  await r.ask(request, w.officer, other.id, { ...r.INFO, questions: ['A?', 'B?'] });
  const { context, page, seen } = await open(
    browser,
    clientUrl,
    storage(w.owner, session, 'en'),
    MOBILE,
  );
  const form = `/applications/${w.made.id}/respond`;
  await page.goto(`/pets/${w.made.pet.id}`);
  await d.mark(page);
  await page.getByRole('link', { name: d.c.respond }).click();
  await d.fillResponse(page);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp('/pets/'));
  await page.goForward();
  await d.expectResponse(page);
  await page.getByRole('link', { name: d.c.back }).click();
  await page.getByRole('link', { name: d.c.respond }).click();
  await d.expectResponse(page);
  await page.screenshot({ path: `${r.out}/draft-client-restored-390.png`, fullPage: true });
  // another application of the same client has its own, empty form
  await d.go(page, `/applications/${other.id}/respond`);
  await d.expectEmptyResponse(page);
  // an expired access token is renewed without losing the draft
  await page.evaluate(() => localStorage.setItem('accessToken', 'expired.test.token'));
  await d.go(page, '/pets');
  await page.waitForLoadState('networkidle');
  await d.go(page, form);
  await d.expectResponse(page);
  // a refused send keeps everything
  await d.fileInput(page).setInputFiles(h.part('bad.pdf', 'application/pdf', Buffer.from('<p>')));
  await page.getByRole('button', { name: d.c.submit }).click();
  await expect(page.getByRole('alert')).toHaveText(d.c.errors.rejected);
  await page.goBack();
  await page.goForward();
  await expect(page.getByText('bad.pdf')).toBeVisible();
  await d.fileInput(page).setInputFiles(d.proof());
  await page.goBack();
  await page.goForward();
  await d.expectResponse(page);
  // the restored file is the one that is sent
  await page.getByRole('button', { name: d.c.submit }).click();
  await expect(page.getByText(d.c.sent)).toBeVisible();
  const sent = await (await request.get(r.mine(w.made.id), bearer(w.owner))).json();
  expect(sent.infoRequests[0].answers).toEqual(['Draft one', 'Draft two\nwith a line']);
  expect(sent.documents.map((x: { size: number }) => x.size)).toContain(h.pdf(321).length);
  await d.go(page, form);
  await expect(page).toHaveURL(new RegExp(`/applications/${w.made.id}$`));
  await d.sameDocument(page);

  // a new request after a half-written one starts empty
  await d.go(page, `/applications/${other.id}/respond`);
  await d.fillResponse(page);
  await d.go(page, '/pets');
  const old = (await (await request.get(r.mine(other.id), bearer(w.owner))).json()).infoRequests[0];
  const done = await r.respond(request, w.owner, other.id, old.id, {
    STERILISATION_PROOF: d.proof(),
    answers: 'from another device',
  });
  expect(done.status()).toBe(400); // two questions, one answer
  const form2 = new FormData();
  form2.append('requestId', old.id);
  form2.append('answers', 'x');
  form2.append('answers', 'y');
  form2.append('STERILISATION_PROOF', new Blob([h.pdf()]), 'p.pdf');
  const ok = await request.post(r.mine(other.id, '/response'), {
    ...bearer(w.owner),
    multipart: form2,
  });
  expect(ok.status()).toBe(200);
  await r.ask(request, w.officer, other.id, { ...r.INFO, questions: ['C?', 'D?'] });
  await d.go(page, `/applications/${other.id}/respond`);
  await expect(page.getByText('C?')).toBeVisible();
  await d.expectEmptyResponse(page);
  // a reload forgets, as documented
  await d.fillResponse(page);
  await page.reload();
  await d.expectEmptyResponse(page);
  expect.soft(seen.filter((x) => !/status of (400|401)/.test(x))).toEqual([]);
  await context.close();
});

test('client draft is gone after logout, expiry, another tab and another user', async ({
  browser,
  request,
}) => {
  test.setTimeout(150_000);
  const w = await d.waiting(request);
  const b = await d.waiting(request);
  const { context, page } = await open(browser, clientUrl, storage(w.owner, session, 'en'), MOBILE);
  const form = `/applications/${w.made.id}/respond`;
  const draft = async () => {
    await d.go(page, form);
    await d.fillResponse(page);
    await d.go(page, '/pets');
  };
  const gone = async () => {
    await d.go(page, form);
    await d.expectEmptyResponse(page);
    await d.sameDocument(page);
  };
  await page.goto('/pets');
  await d.mark(page);

  await draft();
  await d.clientLogout(page);
  await d.clientSignIn(page, w.phone);
  await gone();

  await draft();
  await d.killSession(page);
  await d.go(page, '/profile');
  await expect(page).toHaveURL(/\/login$/);
  await d.clientSignIn(page, w.phone);
  await gone();

  await draft();
  await d.clientLogout(page);
  await d.clientSignIn(page, b.phone);
  await d.go(page, form);
  await expect(page.getByText(d.c.notFound)).toBeVisible();
  await expect(page.getByText('vet-proof.pdf')).toHaveCount(0);
  await d.go(page, `/applications/${b.made.id}/respond`);
  await d.expectEmptyResponse(page);
  await d.clientLogout(page);
  await d.clientSignIn(page, w.phone);
  await gone();

  await draft();
  const second = await context.newPage();
  await second.goto('/pets');
  await d.clientLogout(second);
  await d.clientSignIn(second, w.phone);
  await gone();

  // signed out elsewhere while the form is still open here
  await d.fillResponse(page);
  await d.clientLogout(second);
  await d.clientSignIn(second, w.phone);
  await d.go(page, '/pets');
  await gone();
  await context.close();
});

test('Back while the response is still being sent', async ({ browser, request }) => {
  const w = await d.waiting(request);
  const { context, page, seen } = await open(
    browser,
    clientUrl,
    storage(w.owner, session, 'en'),
    MOBILE,
  );
  await page.goto(`/pets/${w.made.pet.id}`);
  await page.getByRole('link', { name: d.c.respond }).click();
  await d.fillResponse(page);
  await page.route('**/response', async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await page.getByRole('button', { name: d.c.submit }).click();
  await page.goBack();
  await page.waitForTimeout(3000);
  console.log('after Back during send, the page is', new URL(page.url()).pathname);
  const sent = await (await request.get(r.mine(w.made.id), bearer(w.owner))).json();
  expect(sent.status).toBe('PENDING');
  expect.soft(seen).toEqual([]);
  await context.close();
});
