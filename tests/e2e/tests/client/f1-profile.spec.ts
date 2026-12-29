import { test, expect } from '@playwright/test';
import {
  out,
  api,
  clientUrl,
  MOBILE,
  WEB,
  run,
  takenNic,
  otpFor,
  shot,
  noOverflow,
  watch,
  open,
  fillAddress,
  token,
  registerUser,
} from './f1-profile.helpers';

// QA run against the docker stack (reads the OTP from the backend log):
//   QA_F1=1 pnpm --filter @petlanka/e2e test f1- --project=client --workers=1
test.skip(!process.env['QA_F1'], 'needs the docker compose stack; set QA_F1=1');

const mainPhone = `761${run}`;
const webEmail = `qa.web.${run}@example.com`;

test('mobile: sign up, profile, edit, languages, logout (video)', async ({ browser, request }) => {
  test.setTimeout(120_000);
  // another account that owns a NIC, for the "already in use" case
  await registerUser(request, `+94762${run}`, 'Nimali Sample', takenNic);

  const context = await browser.newContext({
    viewport: MOBILE,
    baseURL: clientUrl,
    recordVideo: { dir: `${out}/raw`, size: MOBILE },
  });
  const page = await context.newPage();
  const seen: string[] = [];
  watch(page, seen);
  const beat = 700;
  try {
    await page.goto('/');
    await shot(page, 'm01-welcome', beat);
    await page.getByRole('button', { name: 'Sign Up' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await shot(page, 'm02-signup-login', beat);
    await page.locator('input[type=tel]').fill(mainPhone);
    await page.getByRole('button', { name: 'Send one-time code' }).click();
    await expect(page).toHaveURL(/login\/verify/);
    const code = await otpFor(`+94${mainPhone}`);
    const boxes = page.getByRole('textbox');
    await boxes.first().pressSequentially(code === '000000' ? '111111' : '000000');
    await page.getByRole('button', { name: 'Verify & continue' }).click();
    await expect(page.getByText('Invalid or expired code')).toBeVisible();
    await shot(page, 'm03-wrong-otp', beat);
    await boxes.nth(0).fill(code[0] ?? '');
    await expect(page.getByText('Invalid or expired code')).toBeHidden();
    for (const [i, d] of [...code].entries()) await boxes.nth(i).fill(d);
    await page.getByRole('button', { name: 'Verify & continue' }).click();

    await expect(page).toHaveURL(/\/register$/);
    const identity = page.getByLabel('Phone');
    await expect(identity).toHaveValue(`+94${mainPhone}`);
    await expect(identity).not.toBeEditable();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Full name is required')).toBeVisible();
    await shot(page, 'm04-register-validation', beat);
    await page.getByPlaceholder('Full Name *').fill('Ruwan Testperson');
    await page.getByPlaceholder('NIC Number *').fill(takenNic);
    await fillAddress(page);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('This NIC is already in use')).toBeVisible();
    await shot(page, 'm05-register-nic-in-use', beat);
    await page.getByPlaceholder('NIC Number *').fill(`199000${run}`);
    const registered = page.waitForRequest((r) => r.url().endsWith('/auth/register'));
    await page.getByRole('button', { name: 'Continue' }).click();
    expect(Object.keys((await registered).postDataJSON() as object).sort()).toEqual([
      'city',
      'district',
      'fullName',
      'nic',
      'province',
      'streetAddress',
    ]);
    await expect(page).toHaveURL(/\/home$/);
    await shot(page, 'm06-home', beat);

    await page.getByRole('link', { name: 'Profile' }).click();
    await expect(page.getByText('Ruwan Testperson')).toBeVisible();
    await expect(page.getByText(`NIC 199000${run}`)).toBeVisible();
    await expect(page.getByText(`+94${mainPhone}`)).toBeVisible();
    await noOverflow(page);
    await shot(page, 'm07-profile', beat);

    await page.getByRole('button', { name: 'Edit Profile' }).click();
    await expect(page.getByLabel('Phone')).not.toBeEditable();
    const nic = page.getByLabel('NIC Number');
    await nic.fill('123');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByText('NIC must be 9 digits')).toBeVisible();
    await shot(page, 'm08-edit-invalid-nic', beat);
    await nic.fill(takenNic);
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByText('This NIC is already in use')).toBeVisible();
    await shot(page, 'm09-edit-nic-in-use', beat);
    await nic.fill(`199000${run}`);
    await page.getByLabel('Full Name').fill('Ruwan Updated');
    const patched = page.waitForRequest((r) => r.method() === 'PATCH');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    const body = (await patched).postDataJSON() as Record<string, unknown>;
    expect(body).not.toHaveProperty('phone');
    expect(body).not.toHaveProperty('email');
    await expect(page.getByText('Ruwan Updated')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Ruwan Updated')).toBeVisible();
    await shot(page, 'm10-after-reload', beat);

    await page.getByRole('button', { name: 'සිංහල' }).click();
    await expect(page.getByRole('heading', { name: 'පැතිකඩ' })).toBeVisible();
    await noOverflow(page);
    await shot(page, 'm11-profile-si', beat);
    await page.getByRole('button', { name: 'தமிழ்' }).click();
    await expect(page.getByRole('heading', { name: 'சுயவிவரம்' })).toBeVisible();
    await noOverflow(page);
    await shot(page, 'm12-profile-ta', beat);
    await page.getByRole('button', { name: 'English' }).click();

    const refreshToken = await token(page, 'refreshToken');
    await page.getByRole('button', { name: 'Log Out' }).click();
    await expect(page).toHaveURL(`${clientUrl}/`);
    await expect(page.getByRole('button', { name: 'Sign Up' })).toBeVisible();
    expect(await token(page, 'refreshToken')).toBeNull();
    expect(await token(page, 'accessToken')).toBeNull();
    const reuse = await request.post(`${api}/auth/refresh`, { data: { refreshToken } });
    expect(reuse.status()).toBe(401);
    await shot(page, 'm13-logged-out', beat);
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login$/);
    await shot(page, 'm14-profile-redirects', beat);
    for (const path of ['/home', '/pets', '/register']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
  } finally {
    console.log(seen.join('\n'));
    await context.close();
    await page.video()?.saveAs(`${out}/video.webm`);
    await page.video()?.delete();
  }
});

test('web 1440: email identity, profile, edit, header, languages, logout', async ({ browser }) => {
  const { context, page, seen } = await open(browser, WEB);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Email' }).click();
  await page.getByPlaceholder('Email address').fill(webEmail);
  await page.getByRole('button', { name: 'Send one-time code' }).click();
  await expect(page).toHaveURL(/login\/verify/);
  const code = await otpFor(webEmail);
  await shot(page, 'w01-otp');
  for (const [i, d] of [...code].entries()) await page.getByRole('textbox').nth(i).fill(d);
  await page.getByRole('button', { name: 'Verify & continue' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await page.reload();
  await expect(page.getByLabel('Email')).toHaveValue(webEmail);
  await expect(page.getByLabel('Email')).not.toBeEditable();
  await page.getByPlaceholder('Full Name *').fill('Kamala Webtest');
  await page.getByPlaceholder('NIC Number *').fill(`199100${run}`);
  await fillAddress(page);
  await page.getByRole('checkbox').check();
  await noOverflow(page);
  await shot(page, 'w02-register');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.getByRole('link', { name: 'Profile' }).first().click();
  await expect(page.getByText('Kamala Webtest').last()).toBeVisible();
  await expect(page.getByText(webEmail)).toBeVisible();
  await expect(page.locator('header').getByText('KW')).toBeVisible();
  await noOverflow(page);
  await shot(page, 'w03-profile');
  await page.getByRole('button', { name: 'Edit Profile' }).click();
  await expect(page.getByLabel('Email')).not.toBeEditable();
  await expect(page.getByLabel('Phone')).toHaveCount(0);
  await shot(page, 'w04-edit');
  await page.getByLabel('Full Name').fill('Sunil Renamed');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.locator('header').getByText('SR')).toBeVisible();
  for (const [lang, label] of [
    ['si', 'සිංහල'],
    ['ta', 'தமிழ்'],
  ] as const) {
    await page.getByRole('button', { name: label }).click();
    await noOverflow(page);
    await shot(page, `w05-profile-${lang}`);
    await page.locator('main button[aria-label]').click();
    await shot(page, `w06-edit-${lang}`);
    await page.locator('form button[type=button]').click();
  }
  await page.getByRole('button', { name: 'English' }).click();
  await page.locator('main button', { hasText: 'Log Out' }).click();
  await expect(page).toHaveURL(`${clientUrl}/`);
  await page.goBack();
  await expect(page.getByText('Sunil Renamed')).toHaveCount(0);
  console.log(seen.join('\n'));
  await context.close();
});
