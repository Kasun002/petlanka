import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';

export const root = resolve(__dirname, '../../../..');
export const out = resolve(root, 'qa-artifacts/f1-profile');
export const api = 'http://localhost:3000/api/v1/client';
export const clientUrl = process.env['E2E_CLIENT_URL'] ?? 'http://localhost:5173';
export const MOBILE = { width: 390, height: 844 };
export const WEB = { width: 1440, height: 900 };
export const run = String(Date.now()).slice(-6);
export const takenNic = `198800${run}`;

export const otpFor = async (id: string): Promise<string> => {
  const read = (): string => {
    const logs = execSync('docker compose logs backend --since 1m', { cwd: root }).toString();
    const escaped = id.replace(/[+.]/g, '\\$&');
    return [...logs.matchAll(new RegExp(`\\[OTP\\] ${escaped}: (\\d{6})`, 'g'))].pop()?.[1] ?? '';
  };
  await expect.poll(read).toMatch(/^\d{6}$/);
  return read();
};

export const shot = async (page: Page, name: string, pause = 0): Promise<void> => {
  await page.waitForTimeout(pause);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
};

export const noOverflow = async (page: Page): Promise<void> => {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect.soft(extra, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(0);
};

/** Console errors, page errors and failed API calls, printed at the end of each test. */
export const watch = (page: Page, seen: string[]): void => {
  page.on('console', (m) => m.type() === 'error' && seen.push(`console: ${m.text()}`));
  page.on('pageerror', (e) => seen.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) seen.push(`${r.status()} ${r.request().method()} ${r.url()}`);
  });
};

export const open = async (browser: Browser, size = MOBILE, lang = 'en') => {
  const context = await browser.newContext({ viewport: size, baseURL: clientUrl });
  await context.addInitScript((l) => {
    if (!localStorage.getItem('petlanka_lang')) localStorage.setItem('petlanka_lang', l);
  }, lang);
  const page = await context.newPage();
  const seen: string[] = [];
  watch(page, seen);
  return { context, page, seen };
};

export const signIn = async (page: Page, phone: string): Promise<void> => {
  await page.goto('/login');
  await page.locator('input[type=tel]').fill(phone);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/login\/verify/);
  const code = await otpFor(`+94${phone}`);
  for (const [i, d] of [...code].entries()) await page.getByRole('textbox').nth(i).fill(d);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/(home|register)$/);
};

export const fillAddress = async (page: Page): Promise<void> => {
  const selects = page.locator('select');
  await selects.nth(0).selectOption('Western');
  await selects.nth(1).selectOption('Colombo');
  await selects.nth(2).selectOption('Colombo 1');
  await page.getByPlaceholder(/Street Address/).fill('12 Sample Lane');
};

export const token = (page: Page, key: string) =>
  page.evaluate((k) => localStorage.getItem(k), key);

/** Creates a registered client through the API. */
export const registerUser = async (
  request: APIRequestContext,
  phone: string,
  fullName: string,
  nic: string,
): Promise<void> => {
  await request.post(`${api}/auth/otp/request`, { data: { phone } });
  const verified = await request.post(`${api}/auth/otp/verify`, {
    data: { phone, code: await otpFor(phone) },
  });
  const { accessToken } = (await verified.json()) as { accessToken: string };
  const made = await request.post(`${api}/auth/register`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: {
      fullName,
      nic,
      province: 'Western',
      district: 'Colombo',
      city: 'Colombo 1',
      streetAddress: '1 Sample Road',
    },
  });
  expect(made.status()).toBe(201);
};
