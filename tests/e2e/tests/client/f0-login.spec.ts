import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, type Browser, type Page } from '@playwright/test';

// QA evidence run against the docker stack (reads the OTP from the backend log):
//   QA_F0=1 pnpm --filter @petlanka/e2e test f0-login --project=client --workers=1
test.skip(!process.env['QA_F0'], 'needs the docker compose stack; set QA_F0=1');

const root = resolve(__dirname, '../../../..');
const out = resolve(root, 'qa-artifacts/f0-local-env');
const adminUrl = process.env['E2E_ADMIN_URL'] ?? 'http://localhost:5174';

const clientUrl = process.env['E2E_CLIENT_URL'] ?? 'http://localhost:5173';
const seed = (key: string): string => {
  const env = readFileSync(resolve(root, 'apps/backend/.env.example'), 'utf8');
  return new RegExp(`^${key}=(.*)$`, 'm').exec(env)?.[1] ?? '';
};

const latestOtp = (phone: string): string => {
  const logs = execSync('docker compose logs backend --since 1m', { cwd: root }).toString();
  return [...logs.matchAll(new RegExp(`\\[OTP\\] \\+94${phone}: (\\d{6})`, 'g'))].pop()?.[1] ?? '';
};

// pauses only so a person can follow the video
const shot = async (page: Page, name: string): Promise<void> => {
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${name}.png` });
};

// one context per test so each video records at its own size
const record = async (
  browser: Browser,
  name: string,
  size: { width: number; height: number },
  run: (page: Page) => Promise<void>,
): Promise<void> => {
  const context = await browser.newContext({ viewport: size, recordVideo: { dir: `${out}/raw`, size } });
  const page = await context.newPage();
  try {
    await run(page);
  } finally {
    await context.close();
    await page.video()?.saveAs(`${out}/${name}.webm`);
    await page.video()?.delete();
  }
};

test('admin logs in with the seeded account', async ({ browser }) => {
  await record(browser, 'admin', { width: 1280, height: 720 }, async (page) => {
    await page.goto(adminUrl);
    const submit = page.getByRole('button', { name: 'Sign in' });
    await submit.click();
    await expect(page.getByText('Email is required')).toBeVisible();
    await shot(page, '01-admin-validation');

    await page.getByPlaceholder('Work email').fill(seed('SEED_ADMIN_EMAIL'));
    await page.getByPlaceholder('Password').fill('wrong-test-password');
    await submit.click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();
    await shot(page, '02-admin-wrong-password');

    await page.getByPlaceholder('Password').fill(seed('SEED_ADMIN_PASSWORD'));
    await submit.click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await shot(page, '03-admin-dashboard');
  });
});

test('client logs in with an OTP from the backend log', async ({ browser }) => {
  await record(browser, 'client', { width: 375, height: 812 }, async (page) => {
    const phone = '770000124';
    await page.goto(clientUrl);
    await shot(page, '04-client-welcome');
    await page.getByRole('button', { name: 'Login' }).click();

    const send = page.getByRole('button', { name: 'Send one-time code' });
    await send.click();
    await expect(page.getByText('Phone number is required')).toBeVisible();
    await shot(page, '05-client-validation');
    await page.getByRole('textbox').fill(phone);
    await send.click();
    await expect(page.getByRole('heading', { name: 'Verify code' })).toBeVisible();

    await expect.poll(() => latestOtp(phone)).toMatch(/^\d{6}$/);
    const code = latestOtp(phone);
    const boxes = page.getByRole('textbox');
    const verify = page.getByRole('button', { name: 'Verify & continue' });
    await boxes.first().pressSequentially(code === '000000' ? '111111' : '000000');
    await verify.click();
    await expect(page.getByText('Invalid or expired code')).toBeVisible();
    await shot(page, '06-client-wrong-otp');

    for (const [i, digit] of [...code].entries()) await boxes.nth(i).fill(digit);
    await shot(page, '07-client-otp-entered');
    await verify.click();
    await expect(page).toHaveURL(/\/(register|home)$/);
    await shot(page, '08-client-signed-in');
  });
});
