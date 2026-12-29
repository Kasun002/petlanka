import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { adminUrl, clientUrl, MOBILE, open, storage, WEB } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { t } from './f4-review.texts';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');

const save = async (page: Page, name: string) => {
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${r.out}/${name}.png`, fullPage: true });
};

for (const lang of ['en', 'si', 'ta']) {
  test(`request, respond, approve through the screens (${lang})`, async ({ browser, request }) => {
    test.setTimeout(150_000);
    const a = t('admin', lang);
    const c = t('client', lang);
    const officer = await r.officer(request);
    const owner = await h.newClient(request);
    const made = await r.apply(request, owner, { name: 'Qa Milo', sterilised: 'false' });
    const adm = await open(browser, adminUrl, storage(officer, officer.admin, lang), WEB);
    const cli = await open(
      browser,
      clientUrl,
      storage(owner, { id: '', type: 'client' }, lang),
      MOBILE,
    );
    const ap = adm.page;
    const cp = cli.page;

    await ap.goto('/applications');
    await ap.getByPlaceholder(a.searchPlaceholder).fill(made.number);
    await expect(ap.locator('tbody tr')).toHaveCount(1);
    await save(ap, `${lang}-01-admin-list`);
    await ap.locator('tbody a').click();
    await expect(ap.getByRole('button', { name: a.decision.approve })).toBeVisible();
    await save(ap, `${lang}-02-admin-review`);
    await ap.getByRole('link', { name: a.decision.requestInfo }).click();
    // validation: nothing ticked, then an empty question, then an empty message
    await ap.getByRole('button', { name: a.request.send }).click();
    await expect(ap.getByRole('alert')).toHaveText(a.request.nothing);
    await ap.getByRole('button', { name: a.request.addQuestion }).click();
    await ap.getByRole('button', { name: a.request.send }).click();
    await expect(ap.getByText(a.request.emptyQuestion)).toBeVisible();
    await ap.locator('li input').fill('Born here or imported?');
    const message = ap.locator('form textarea');
    const text = await message.inputValue();
    await message.fill('');
    await ap.getByRole('button', { name: a.request.send }).click();
    await expect(ap.getByText(a.request.messageRequired)).toBeVisible();
    await message.fill(text);
    await ap.getByLabel(a.documents.MICROCHIP_CERTIFICATE).check();
    await ap.getByLabel(a.documents.PET_PHOTO).check();
    await save(ap, `${lang}-03-admin-request-info`);
    // the "nothing ticked" error from earlier clears once something is asked
    await expect(ap.getByText(a.request.nothing)).toHaveCount(0);
    await ap.getByRole('button', { name: a.request.send }).click();
    await expect(ap).toHaveURL(new RegExp(`/applications/${made.id}$`));
    await expect(ap.getByText(a.infoRequested).first()).toBeVisible();
    await ap.goBack();
    await expect(
      ap.getByRole('button', { name: a.request.send }),
      'Back after sending',
    ).toHaveCount(0);

    await cp.goto(`/pets/${made.pet.id}`);
    await expect(cp.getByRole('heading', { name: c.actionNeeded })).toBeVisible();
    await save(cp, `${lang}-04-client-pet-action-390`);
    await cp.getByRole('link', { name: c.respond }).click();
    await expect(cp.getByRole('heading', { name: c.questions })).toBeVisible();
    await save(cp, `${lang}-05-client-respond-390`);
    await cp.setViewportSize(WEB);
    await save(cp, `${lang}-06-client-respond-1440`);
    await cp.setViewportSize(MOBILE);
    await cp.getByRole('button', { name: c.submit }).click();
    await expect(cp.getByText(c.documentRequired).first()).toBeVisible();
    await expect(cp.getByText(c.answerRequired)).toBeVisible();
    const input = (code: string) => cp.getByLabel(c.documents[code], { exact: true });
    await input('MICROCHIP_CERTIFICATE').setInputFiles(
      h.part('n.txt', 'text/plain', Buffer.from('x')),
    );
    await input('PET_PHOTO').setInputFiles(h.part('p.pdf', 'application/pdf', h.pdf()));
    await expect(cp.locator('li [role=alert]').first()).toBeVisible();
    await save(cp, `${lang}-07-client-respond-errors-390`);
    await input('MICROCHIP_CERTIFICATE').setInputFiles(
      h.part('chip.pdf', 'application/pdf', Buffer.from('<html>not a pdf</html>')),
    );
    await input('PET_PHOTO').setInputFiles(h.part('p.png', 'image/png', h.png()));
    await cp.locator('textarea').fill('Born here');
    await cp.getByRole('button', { name: c.submit }).click();
    await expect(cp.getByRole('alert')).toHaveText(c.errors.rejected);
    await input('MICROCHIP_CERTIFICATE').setInputFiles(
      h.part('chip.pdf', 'application/pdf', h.pdf()),
    );
    await cp.getByRole('button', { name: c.submit }).click();
    await expect(cp.getByText(c.sent)).toBeVisible();
    await save(cp, `${lang}-08-client-sent-390`);
    await cp.goBack();
    await expect(cp.getByRole('button', { name: c.submit }), 'Back after responding').toHaveCount(
      0,
    );

    await ap.goto(`/applications/${made.id}`);
    await expect(ap.getByText('Born here', { exact: true })).toBeVisible();
    for (const [index, ext] of [
      [1, /\.(pdf|png)$/],
      [2, /\.(pdf|png)$/],
    ] as const) {
      const [download] = await Promise.all([
        ap.waitForEvent('download'),
        ap.getByRole('button', { name: a.download }).nth(index).click(),
      ]);
      expect(download.suggestedFilename()).toMatch(ext);
      expect(download.suggestedFilename()).toContain(made.number);
      const bytes = readFileSync((await download.path())!);
      expect([...[h.pdf(), h.png()]].some((b) => b.equals(bytes))).toBeTruthy();
    }
    expect(ap.url()).toContain(`/applications/${made.id}`);
    expect(adm.context.pages().length).toBe(1);
    await save(ap, `${lang}-09-admin-answered`);
    await ap.getByRole('button', { name: a.decision.approve }).click();
    await save(ap, `${lang}-10-admin-approve-modal`);
    await ap.setViewportSize({ width: 320, height: 640 });
    await ap.waitForTimeout(400); // the sidebar drawer slides away
    await expect(ap.getByRole('button', { name: a.approve.confirm, exact: true })).toBeInViewport();
    await ap.screenshot({ path: `${r.out}/${lang}-11-admin-approve-modal-320.png` });
    await ap.getByRole('button', { name: a.cancel }).click();
    await ap.setViewportSize(WEB);
    await ap.getByRole('button', { name: a.decision.approve }).click();
    await ap.getByRole('button', { name: a.approve.confirm, exact: true }).click();
    await expect(ap.getByText(/PL-LIC-/)).toBeVisible();
    await save(ap, `${lang}-12-admin-approved`);

    await cp.goto(`/pets/${made.pet.id}`);
    await expect(cp.getByText(/PL-LIC-/)).toBeVisible();
    await expect(cp.getByRole('heading', { name: c.actionNeeded })).toHaveCount(0);
    await save(cp, `${lang}-13-client-pet-active-390`);
    await cp.goto(`/applications/${made.id}`);
    await expect(cp.getByText(c.approvedText)).toBeVisible();
    await cp.goto(`/applications/${made.id}/respond`);
    await expect(cp).toHaveURL(new RegExp(`/applications/${made.id}$`));
    // the one 400 is the deliberate bad upload above
    expect.soft([...adm.seen, ...cli.seen].filter((x) => !x.includes('status of 400'))).toEqual([]);
    await adm.context.close();
    await cli.context.close();
  });
}

test('reject through the screen, stale screens, unknown ids, long reason', async ({
  browser,
  request,
}) => {
  test.setTimeout(150_000);
  const a = t('admin', 'en');
  const c = t('client', 'en');
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const made = await r.apply(request, owner);
  const adm = await open(browser, adminUrl, storage(officer, officer.admin, 'en'), WEB);
  const stale = await adm.context.newPage();
  const cli = await open(
    browser,
    clientUrl,
    storage(owner, { id: '', type: 'client' }, 'en'),
    MOBILE,
  );
  await stale.goto(`/applications/${made.id}`);
  await expect(stale.getByRole('button', { name: a.decision.approve })).toBeVisible();

  await adm.page.goto(`/applications/${made.id}`);
  await adm.page.getByRole('button', { name: a.decision.reject }).click();
  const confirm = adm.page.getByRole('button', { name: a.reject.confirm, exact: true });
  await confirm.click();
  await expect(adm.page.getByText(a.reject.required)).toBeVisible();
  const reason = 'Vaccination record is unreadable.\nPlease apply again. <b>not bold</b>';
  await adm.page.locator('textarea').last().fill(reason);
  await confirm.click();
  await expect(adm.page.getByText('<b>not bold</b>', { exact: false })).toBeVisible();

  await stale.getByRole('button', { name: a.decision.approve }).click();
  await stale.getByRole('button', { name: a.approve.confirm, exact: true }).click();
  await expect(stale.getByRole('alert')).toContainText(a.errors.conflict);
  await save(stale, 'en-20-admin-conflict');
  await stale.getByRole('button', { name: a.reload }).click();
  await expect(stale.getByRole('button', { name: a.decision.approve })).toHaveCount(0);

  await cli.page.goto(`/applications/${made.id}`);
  await expect(cli.page.getByText('<b>not bold</b>', { exact: false })).toBeVisible();
  await save(cli.page, 'en-21-client-rejected-390');

  // client answers after the officer has already decided
  const other = await r.apply(request, owner);
  await r.ask(request, officer, other.id);
  await cli.page.goto(`/applications/${other.id}/respond`);
  await cli.page
    .getByLabel(c.documents.STERILISATION_PROOF, { exact: true })
    .setInputFiles(h.part('proof.pdf', 'application/pdf', h.pdf()));
  await cli.page.locator('textarea').fill('Born here');
  await r.act(request, officer, other.id, 'reject');
  await cli.page.getByRole('button', { name: c.submit }).click();
  await expect(cli.page.getByRole('alert')).toHaveText(c.errors.conflict);
  await save(cli.page, 'en-22-client-conflict-390');

  await cli.page.goto('/applications/nope404');
  await expect(cli.page.getByText(c.notFound)).toBeVisible();
  await adm.page.goto('/applications/nope404');
  await expect(adm.page.getByText(a.notFound)).toBeVisible();
  const expected = /status of (404|409)/;
  expect.soft([...adm.seen, ...cli.seen].filter((s) => !expected.test(s))).toEqual([]);
  await adm.context.close();
  await cli.context.close();
});
