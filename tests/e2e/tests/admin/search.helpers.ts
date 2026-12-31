import { expect, test, type Browser, type APIRequestContext, type Page } from '@playwright/test';
import { root } from '../client/f2-pets.helpers';
import * as f from './f6-insights.helpers';

export { f };
export const out = `${root}/qa-artifacts/admin-header-search`;
export const SPECIAL = `Zz "100%" <img src=x onerror=alert(1)> O'Brien_&#+\\ end`;
export const en = f.texts('shell');

export const box = (page: Page) => page.locator('input[role=combobox]');
export const group = (page: Page, name: string) => page.getByRole('group', { name });
export const search = async (page: Page, term: string) => {
  await box(page).fill(term);
  await expect(page.getByText(en.search.loading)).toHaveCount(0);
};

/** Scratch backend and database: the dev data and the seeded accounts stay as they are. */
export const scratch = () => {
  test.skip(!process.env['QA_SEARCH'], 'needs the docker compose stack; set QA_SEARCH=1');
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    await f.startScratch();
    f.seed();
    f.scratchSql(`
      insert into "Pet"(id,"ownerId",name,species,breed,sex,sterilised,dob,city,district,"updatedAt")
      values ('qp-special','qo-main',$q$${SPECIAL}$q$,'Dog','x','Male',true,'2020-01-01','x','Kandy',now());
      insert into "Application"(id,"ownerId","petId","submissionId",status,"licenceType","feeAmount","paymentMethod","mockPayment","paidAt","createdAt","updatedAt")
      values ('qa-long','qo-long','qp-long','qs-long','INFO_REQUIRED','ONE_YEAR',100,'CARD',true,now(),now(),now());`);
  });
  test.afterAll(() => f.stopScratch());
};

export const signedIn = async (
  browser: Browser,
  request: APIRequestContext,
  who = f.BOSS,
  lang = 'en',
  width = 1440,
) => {
  const ctx = await f.as(browser, request, who, lang, { width, height: 900 });
  const calls: string[] = [];
  const urls: string[] = [];
  ctx.page.on('request', (r) => r.url().includes('search=') && calls.push(r.url()));
  ctx.page.on('framenavigated', (frame) => urls.push(frame.url()));
  await ctx.page.goto('/');
  return { ...ctx, calls, urls };
};
