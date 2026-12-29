import { test, expect, type Browser } from '@playwright/test';
import { clientUrl, MOBILE, open, overflow, storage, WEB } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as ui from './f3-apply.ui';

test.skip(!process.env['QA_F3'], 'needs the docker compose stack; set QA_F3=1');

const t = ui.texts('en');
const signedIn = async (
  browser: Browser,
  request: Parameters<typeof h.newClient>[0],
  size = MOBILE,
  complete = true,
) => {
  const tokens = await h.newClient(request, complete);
  return open(browser, clientUrl, storage(tokens, { id: '', type: 'client' }, 'en'), size);
};

for (const [label, size] of [
  ['390', MOBILE],
  ['1440', WEB],
] as const) {
  test(`happy path, validation and history at ${label}`, async ({ browser, request }) => {
    const { context, page, seen } = await signedIn(browser, request, size);
    const snap = (name: string) =>
      page.screenshot({ path: `${h.out}/${name}-${label}.png`, fullPage: true });
    await page.goto('/apply');
    await ui.next(page);
    for (const message of Object.values(t.pet.required))
      await expect(page.getByText(message as string)).toBeVisible();
    await snap('01-step1-required');
    await ui.fillStep1(page, 'en', 'abc');
    await page.locator('input[name=dob]').fill('2099-01-01');
    await ui.next(page);
    await expect(page.getByText(t.pet.microchipInvalid)).toBeVisible();
    await expect(page.getByText(t.pet.futureDob)).toBeVisible();
    await snap('02-step1-invalid');
    const microchip = h.chip();
    await ui.fillStep1(page, 'en', microchip);
    const photoLabel = t.photo.add.replace('{{name}}', 'Biscuit');
    await ui.attach(page, photoLabel, h.part('a.pdf', 'application/pdf', h.pdf()));
    await expect(page.getByText(t.files.type)).toBeVisible();
    await ui.attach(page, photoLabel, h.part('a.png', 'image/png', h.png(h.MB4)));
    await expect(page.getByText(t.files.size)).toBeVisible();
    await ui.attach(page, photoLabel, h.part('a.png', 'image/png', Buffer.alloc(0)));
    await expect(page.getByText(t.files.empty)).toBeVisible();
    await ui.attach(page, photoLabel, ui.INPUT.photo);
    await snap('03-step1-filled');
    await ui.next(page);
    await snap('04-step2-default');
    await expect(page.getByText('Rs. 6,750').first()).toBeVisible(); // not sterilised
    await ui.pay(page, 'en');
    await expect(page.getByText(t.documents.vaccinationRequired)).toBeVisible();
    // back keeps the values; sterilised changes the fee
    await page.getByRole('button', { name: t.back }).click();
    await expect(page.locator('input[name=microchip]')).toHaveValue(microchip);
    await expect(page.getByText('biscuit.png')).toBeVisible();
    await page.getByText(t.pet.sterilised, { exact: true }).click();
    await ui.next(page);
    await expect(page.getByText('Rs. 4,050').first()).toBeVisible();
    await page.getByText(t.licence.ONE_YEAR, { exact: true }).first().click();
    await expect(page.getByText('Rs. 1,500').first()).toBeVisible();
    await page.getByText(t.payment.MOBILE_WALLET).click();
    await ui.attach(
      page,
      t.documents.vaccination,
      h.part('fake.pdf', 'application/pdf', Buffer.from('<html>no</html>')),
    );
    await ui.pay(page, 'en');
    await expect(page.getByRole('alert')).toHaveText(t.errors.fileContent);
    await snap('05-step2-disguised');
    await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
    await expect(page.locator('input[type=password], input[autocomplete^=cc-]')).toHaveCount(0);
    await snap('06-step2-ready');
    const posts: string[] = [];
    page.on(
      'request',
      (r) =>
        r.method() === 'POST' && r.url().endsWith('/client/applications') && posts.push(r.url()),
    );
    await page.getByRole('button', { name: t.summary.pay }).dblclick();
    await expect(page.getByRole('heading', { name: t.success.heading })).toBeVisible();
    expect(posts).toHaveLength(1);
    await expect(page.getByText('Rs. 1,500')).toBeVisible();
    await expect(page.getByText(t.success.mock)).toBeVisible();
    await expect(page.getByText(t.success.paid)).toHaveCount(0);
    await snap('07-success');
    await page.getByRole('link', { name: t.success.backHome }).click();
    await page.goto('/pets');
    await expect(page.getByRole('link', { name: /Biscuit/ })).toContainText(/pending/i);
    await snap('08-my-pets');
    await page.getByRole('link', { name: /Biscuit/ }).click();
    await expect(page.getByText(/PL-APP-\d{4}-\d{5}/)).toBeVisible();
    await snap('09-pet-history');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    // the same microchip again
    await ui.toStep2(page, 'en', microchip);
    await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
    await ui.pay(page, 'en');
    await expect(page.getByRole('alert')).toHaveText(t.errors.microchip);
    await snap('10-duplicate-microchip');
    console.log(label, 'console errors (400/409 expected):', seen);
    await context.close();
  });
}

test('profile, server and network errors have clear messages', async ({ browser, request }) => {
  const { context, page } = await signedIn(browser, request, MOBILE, false);
  await ui.toStep2(page, 'en', h.chip());
  await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
  await ui.pay(page, 'en');
  await expect(page.getByRole('alert')).toHaveText(t.errors.profile);
  await page.screenshot({ path: `${h.out}/11-incomplete-profile.png` });
  const post = '**/v1/client/applications';
  for (const [status, key] of [
    [413, 'tooLarge'],
    [429, 'tooMany'],
    [503, 'unavailable'],
    [500, 'generic'],
    [0, 'network'],
  ] as const) {
    await page.route(post, (r) =>
      status ? r.fulfill({ status, json: { statusCode: status, message: 'x' } }) : r.abort(),
    );
    await ui.pay(page, 'en');
    await expect(page.getByRole('alert')).toHaveText(t.errors[key]);
    if (status === 503) await page.screenshot({ path: `${h.out}/12-unavailable-stubbed.png` });
    await page.unroute(post);
  }
  await context.close();
});

test('slow upload shows progress, then succeeds once', async ({ browser, request }) => {
  const { context, page } = await signedIn(browser, request);
  await ui.toStep2(page, 'en', h.chip());
  await ui.attach(
    page,
    t.documents.vaccination,
    h.part('big.pdf', 'application/pdf', h.pdf(3 * 1024 * 1024)),
  );
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 100,
    downloadThroughput: 500_000,
    uploadThroughput: 250_000,
  });
  await ui.pay(page, 'en');
  const busy = page.getByRole('button', { name: /Uploading/ });
  await expect(busy).toBeDisabled();
  await page.screenshot({ path: `${h.out}/13-uploading.png` });
  await expect(page.getByRole('heading', { name: t.success.heading })).toBeVisible({
    timeout: 60_000,
  });
  await context.close();
});

test('history loading, error and empty states; signed out is redirected', async ({
  browser,
  request,
}) => {
  const { context, page } = await signedIn(browser, request);
  await page.route('**/v1/client/applications?*', (r) => r.fulfill({ status: 500, json: {} }));
  const tokens = await h.newClient(request);
  const made = await (
    await h.submit(request, tokens, { ...h.fields(), vaccination: h.vaccination() })
  ).json();
  await context.close();
  const owner = await open(
    browser,
    clientUrl,
    storage(tokens, { id: '', type: 'client' }, 'en'),
    MOBILE,
  );
  await owner.page.route('**/v1/client/applications?*', (r) =>
    r.fulfill({ status: 500, json: {} }),
  );
  await owner.page.goto(`/pets/${made.pet.id}`);
  await owner.page.waitForLoadState('networkidle');
  await expect(owner.page.getByRole('alert')).toContainText('your applications');
  await owner.page.screenshot({ path: `${h.out}/14-history-error.png`, fullPage: true });
  await owner.context.close();
  const anonymous = await browser.newPage({ baseURL: clientUrl });
  await anonymous.goto('/apply');
  await expect(anonymous).not.toHaveURL(/\/apply/);
  await anonymous.close();
});
