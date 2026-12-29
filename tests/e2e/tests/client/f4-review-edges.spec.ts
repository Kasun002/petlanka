import { test, expect, type Page } from '@playwright/test';
import { adminUrl, bearer, clientUrl, MOBILE, open, sql, storage, WEB } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { t } from './f4-review.texts';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');

const save = async (page: Page, name: string) => {
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${r.out}/${name}.png`, fullPage: true });
};

test('a 500 character answer with a line break can be sent from the form', async ({
  browser,
  request,
}) => {
  const c = t('client', 'en');
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const made = await r.apply(request, owner);
  await r.ask(request, officer, made.id, { ...r.INFO, documents: [] });
  const cli = await open(
    browser,
    clientUrl,
    storage(owner, { id: '', type: 'client' }, 'en'),
    MOBILE,
  );
  await cli.page.goto(`/applications/${made.id}/respond`);
  const box = cli.page.locator('textarea');
  // typed like a person: the box itself stops at 500 characters
  await box.fill(`${'a'.repeat(249)}\n${'b'.repeat(250)}`);
  expect((await box.inputValue()).length).toBe(500);
  await cli.page.getByRole('button', { name: c.submit }).click();
  await expect(cli.page.getByText(c.sent).or(cli.page.getByRole('alert'))).toBeVisible();
  await save(cli.page, 'long-answer-390');
  await expect(cli.page.getByText(c.sent)).toBeVisible();
  const stored = await (await request.get(r.mine(made.id), bearer(owner))).json();
  expect(stored.infoRequests[0].answers[0]).toBe(`${'a'.repeat(249)}\n${'b'.repeat(250)}`);
  await cli.context.close();
});

test('the same question twice: kept once, and old duplicate rows still render', async ({
  browser,
  request,
}) => {
  const c = t('client', 'en');
  const a = t('admin', 'en');
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const made = await r.apply(request, owner);
  await r.ask(request, officer, made.id, {
    ...r.INFO,
    documents: [],
    questions: ['Same?', ' Same? '],
  });
  const full = await (await request.get(r.mine(made.id), bearer(owner))).json();
  expect(full.infoRequests[0].questions).toEqual(['Same?']);

  // a request stored before the fix, on this run's own row
  sql(`update "InfoRequest" set questions = array['Same?', 'Same?']
       where id = '${full.infoRequests[0].id}';`);
  const cli = await open(
    browser,
    clientUrl,
    storage(owner, { id: '', type: 'client' }, 'en'),
    MOBILE,
  );
  await cli.page.goto(`/applications/${made.id}/respond`);
  const boxes = cli.page.locator('textarea');
  await expect(boxes).toHaveCount(2);
  await boxes.nth(0).fill('First answer');
  await boxes.nth(1).fill('Second answer');
  await cli.page.getByRole('button', { name: c.submit }).click();
  await expect(cli.page.getByText(c.sent)).toBeVisible();
  await expect(cli.page.getByText('Second answer')).toBeVisible();
  const adm = await open(browser, adminUrl, storage(officer, officer.admin, 'en'), WEB);
  await adm.page.goto(`/applications/${made.id}`);
  await expect(adm.page.getByRole('heading', { name: a.history.title })).toBeVisible();
  await expect(adm.page.getByText('First answer')).toBeVisible();
  await expect(adm.page.getByText('Second answer')).toBeVisible();
  expect.soft([...cli.seen, ...adm.seen].map((x) => x.slice(0, 90))).toEqual([]);
  await cli.context.close();
  await adm.context.close();
});
