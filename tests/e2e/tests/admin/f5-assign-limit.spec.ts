import { test, expect, type APIRequestContext } from '@playwright/test';
import * as f from './f5-assign.helpers';
import * as u from './f5-assign-ui.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
test.afterAll(async ({ request }) => f.cleanUp(request));

const BODY = '{"statusCode":429,"message":"Too many attempts, try again later"}';
const WRONG = 'wrong-password-1';
const nobody = (tag: string) => `f5qa.${f.run}.${tag}@test.lk`;

/** What a caller can tell apart: status, body and headers, without the clock. */
const answer = async (request: APIRequestContext, email: string, password = WRONG) => {
  const res = await f.login(request, email, password);
  // the per IP counters move with every request, whatever the email
  const headers = Object.fromEntries(
    Object.entries(res.headers()).filter(([k]) => k !== 'date' && !k.startsWith('x-ratelimit')),
  );
  return { status: res.status(), body: await res.text(), headers };
};

const attempts = async (request: APIRequestContext, email: string, count: number) => {
  const out = [];
  for (let i = 0; i < count; i += 1) out.push(await answer(request, email));
  return out;
};

test('account lock: same answers for every kind of email, success resets', async ({ request }) => {
  const sa = await f.seed(request);
  const real = await f.staff(request, 'ADMIN');
  const gone = await f.staff(request, 'ADMIN');
  await request.post(`${f.users}/${gone.id}/deactivate`, f.bearer(sa));
  const other = await f.staff(request, 'ADMIN');

  const known = await attempts(request, real.email, 7);
  expect(known.map((r) => r.status)).toEqual([401, 401, 401, 401, 401, 429, 429]);
  expect(known[5]!.body).toBe(BODY);
  expect(known[5]!.headers['retry-after']).toBeUndefined();
  expect(await attempts(request, nobody('none'), 7)).toEqual(known);
  expect(await attempts(request, gone.email, 7)).toEqual(known);
  expect((await answer(request, real.email, real.password)).status, 'right password').toBe(429);
  expect((await answer(request, real.email.toUpperCase(), real.password)).status).toBe(429);
  expect((await answer(request, other.email, other.password)).status, 'others free').toBe(201);
  // the lock is on signing in only; the open session and its refresh carry on
  expect((await request.get(`${f.api}/admin/applications`, f.bearer(real))).status()).toBe(200);
  const renewed = await request.post(`${f.api}/admin/auth/refresh`, {
    data: { refreshToken: real.refreshToken },
  });
  expect(renewed.status()).toBe(201);

  for (let round = 0; round < 3; round += 1) {
    const four = await attempts(request, other.email, 4);
    expect(four.map((r) => r.status)).toEqual([401, 401, 401, 401]);
    expect((await answer(request, other.email, other.password)).status).toBe(201);
  }
  // rejected input is not counted
  for (let i = 0; i < 8; i += 1) {
    expect((await answer(request, other.email, 'short')).status).toBe(400);
  }
  expect((await answer(request, other.email, other.password)).status).toBe(201);
});

test('parallel guesses cannot pass the cap; timing does not tell accounts apart', async ({
  request,
}) => {
  const real = await f.staff(request, 'ADMIN');
  for (const email of [real.email, nobody('parallel')]) {
    const codes = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        answer(request, i % 2 ? email.toUpperCase() : email).then((r) => r.status),
      ),
    );
    expect(codes.filter((c) => c === 401).length, `${codes}`).toBe(5);
    expect(codes.filter((c) => c === 429).length).toBe(25);
  }
  const timed = async (email: string) => {
    const start = Date.now();
    expect((await answer(request, email)).status).toBe(401);
    return Date.now() - start;
  };
  const exists: number[] = [];
  const missing: number[] = [];
  for (let n = 0; n < 3; n += 1) {
    const account = await f.staff(request, 'MODERATOR');
    for (let i = 0; i < 4; i += 1) {
      exists.push(await timed(account.email));
      missing.push(await timed(nobody(`time${n}`)));
    }
  }
  const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1]!;
  console.log(`median ms: existing ${median(exists)}, unknown ${median(missing)}`);
  expect(Math.abs(median(exists) - median(missing))).toBeLessThan(30);
});

test('sign-in messages per status, en/si/ta', async ({ browser, request }) => {
  test.setTimeout(120_000);
  const account = await f.staff(request, 'ADMIN');
  for (const lang of ['en', 'si', 'ta']) {
    const t = u.texts('auth', lang).login;
    for (const width of [390, 1440]) {
      const context = await browser.newContext({
        baseURL: u.adminUrl,
        viewport: { width, height: 800 },
      });
      await context.addInitScript((l) => localStorage.setItem('petlanka_lang', l), lang);
      const page = await context.newPage();
      await page.goto('/login');
      const email = nobody(`ui-${lang}-${width}`);
      await page.getByPlaceholder(t.emailPlaceholder).fill(email);
      await page.locator('input[type=password]').fill(WRONG);
      const submit = page.getByRole('button', { name: t.submitBtn });
      const alert = page.getByRole('alert');
      for (let i = 0; i < 5; i += 1) {
        const done = page.waitForResponse((r) => r.url().endsWith('/admin/auth/login'));
        await submit.click();
        expect((await done).status()).toBe(401);
        await expect(alert).toHaveText(t.failed);
      }
      await submit.click();
      await expect(alert).toHaveText(t.tooMany);
      await u.shot(page, `${lang}-login-429-${width}`);
      for (const fake of [500, 400, 0]) {
        await page.route('**/admin/auth/login', (route) =>
          fake ? route.fulfill({ status: fake, json: {} }) : route.abort(),
        );
        await submit.click();
        await expect(alert, `${fake}`).toHaveText(t.error);
        await page.unroute('**/admin/auth/login');
      }
      await u.shot(page, `${lang}-login-error-${width}`);
      expect(await u.overflow(page)).toBe(0);
      // a working account signs in from the same form
      await page.getByPlaceholder(t.emailPlaceholder).fill(account.email);
      await page.locator('input[type=password]').fill(account.password);
      await submit.click();
      await expect(page).toHaveURL(`${u.adminUrl}/`);
      await context.close();
    }
  }
});
