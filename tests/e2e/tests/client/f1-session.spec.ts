import { test, expect, type Page } from '@playwright/test';
import {
  out,
  api,
  clientUrl,
  run,
  otpFor,
  shot,
  noOverflow,
  watch,
  open,
  signIn,
  token,
  registerUser,
} from './f1-profile.helpers';

// QA run against the docker stack (reads the OTP from the backend log):
//   QA_F1=1 pnpm --filter @petlanka/e2e test f1- --project=client --workers=1
test.skip(!process.env['QA_F1'], 'needs the docker compose stack; set QA_F1=1');

const mainPhone = `765${run}`;

test.beforeAll(async ({ playwright }) => {
  if (!process.env['QA_F1']) return;
  const request = await playwright.request.newContext();
  await registerUser(request, `+94${mainPhone}`, 'Ruwan Updated', `199200${run}`);
  await request.dispose();
});

test('session expiry, two tabs, offline logout, load failure', async ({ browser, request }) => {
  test.setTimeout(90_000);
  const { context, page, seen } = await open(browser);
  await signIn(page, mainPhone);
  await page.goto('/profile');
  await expect(page.getByText('Ruwan Updated')).toBeVisible();

  const expire = (p: Page) =>
    p.evaluate(() => localStorage.setItem('accessToken', 'expired.test.token'));
  let before = await token(page, 'refreshToken');
  await expire(page);
  await page.reload();
  await expect(page.getByText('Ruwan Updated')).toBeVisible();
  expect(await token(page, 'refreshToken')).not.toBe(before);

  const second = await context.newPage();
  watch(second, seen);
  await second.goto('/profile');
  await expect(second.getByText('Ruwan Updated')).toBeVisible();
  let refreshes = 0;
  context.on('request', (r) => r.url().endsWith('/auth/refresh') && refreshes++);
  await expire(page);
  await Promise.all([page.reload(), second.reload()]);
  await expect(page.getByText('Ruwan Updated')).toBeVisible();
  await expect(second.getByText('Ruwan Updated')).toBeVisible();
  console.log('refresh calls for two tabs:', refreshes);

  // logout with an expired access token must revoke the rotated refresh token
  await expire(page);
  await page.getByRole('button', { name: 'Log Out' }).click();
  await expect(page).toHaveURL(`${clientUrl}/`);
  await second.reload();
  await expect(second).toHaveURL(/\/login$/);
  await second.close();

  // both tokens dead: redirect to login and clear storage
  await signIn(page, mainPhone);
  await page.goto('/profile');
  await expect(page.getByText('Ruwan Updated')).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem('accessToken', 'expired.test.token');
    localStorage.setItem('refreshToken', 'revoked.test.token');
  });
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  expect(await token(page, 'user')).toBeNull();
  await shot(page, 'm15-session-expired');

  // profile load failure keeps logout; 5xx keeps the session
  await signIn(page, mainPhone);
  await page.route('**/client/me', (r) => r.fulfill({ status: 500, json: {} }));
  await page.goto('/profile');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log Out' })).toBeVisible();
  await shot(page, 'm16-load-failed');
  await page.unroute('**/client/me');

  // offline logout still signs out locally
  await page.reload();
  await expect(page.getByText('Ruwan Updated')).toBeVisible();
  before = await token(page, 'refreshToken');
  await page.route('**/auth/logout', (r) => r.abort('internetdisconnected'));
  await page.getByRole('button', { name: 'Log Out' }).click();
  await expect(page).toHaveURL(`${clientUrl}/`);
  expect(await token(page, 'refreshToken')).toBeNull();
  const after = await request.post(`${api}/auth/refresh`, { data: { refreshToken: before } });
  console.log('refresh token after offline logout:', after.status());

  // logout when both tokens are already dead still ends on Welcome
  await page.unroute('**/auth/logout');
  await signIn(page, mainPhone);
  await page.goto('/profile');
  await expect(page.getByText('Ruwan Updated')).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem('accessToken', 'expired.test.token');
    localStorage.setItem('refreshToken', 'revoked.test.token');
  });
  await page.getByRole('button', { name: 'Log Out' }).click();
  await expect(page).toHaveURL(`${clientUrl}/`);
  expect(await token(page, 'user')).toBeNull();
  console.log(seen.join('\n'));
  await context.close();
});

test('si and ta: auth screens and edit form at 390 and 320', async ({ browser }) => {
  test.setTimeout(90_000);
  for (const lang of ['si', 'ta']) {
    for (const width of [390, 320]) {
      const { context, page } = await open(browser, { width, height: 844 }, lang);
      const tag = `${lang}-${width}`;
      await page.goto('/');
      await noOverflow(page);
      await shot(page, `l-${tag}-welcome`);
      await page.locator('button').nth(1).click(); // Sign Up
      await expect(page.locator('input[type=tel]')).toBeVisible();
      await page.locator('input[type=tel]').fill('12');
      await page.locator('button[type=submit]').click();
      await expect(page.getByText('(+94XXXXXXXXX)')).toBeVisible();
      await expect(page.getByText('Enter a valid Sri Lanka')).toHaveCount(0);
      await noOverflow(page);
      await shot(page, `l-${tag}-signup`);
      // a fresh number each pass, so register is reachable
      const phone = `76${lang === 'si' ? 3 : 4}${width === 390 ? 1 : 2}${run.slice(1)}`;
      await page.locator('input[type=tel]').fill(phone);
      await page.locator('button[type=submit]').click();
      await expect(page).toHaveURL(/login\/verify/);
      const code = await otpFor(`+94${phone}`);
      await page
        .getByRole('textbox')
        .first()
        .fill(code === '000000' ? '1' : '0');
      await page.locator('button[type=submit]').click();
      await noOverflow(page);
      for (const box of await page.getByRole('textbox').all()) {
        const { x, width: w } = (await box.boundingBox())!;
        expect(x >= 0 && x + w <= width, `OTP box clipped at ${width}px`).toBe(true);
      }
      await shot(page, `l-${tag}-otp`);
      for (const [i, d] of [...code].entries()) await page.getByRole('textbox').nth(i).fill(d);
      await page.locator('button[type=submit]').click();
      await expect(page).toHaveURL(/\/register$/);
      await page.locator('button[type=submit]').click();
      await noOverflow(page);
      await shot(page, `l-${tag}-register`);
      await context.close();
    }
    const { context, page } = await open(browser, { width: 320, height: 844 }, lang);
    await signIn(page, mainPhone);
    await page.goto('/profile');
    await expect(page.getByText('Ruwan Updated')).toBeVisible();
    await noOverflow(page);
    await shot(page, `l-${lang}-320-profile`);
    await page.locator('main button[aria-label]').click();
    await page.locator('form input[type=text]').first().fill('');
    await page.locator('button[type=submit]').click();
    await noOverflow(page);
    await shot(page, `l-${lang}-320-edit`);
    await context.close();
  }
});
