import { test, expect, type Page } from '@playwright/test';
import { clientLogin, clientUrl, open, overflow, storage, bearer } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as ui from './f3-apply.ui';

test.skip(!process.env['QA_F3'], 'needs the docker compose stack; set QA_F3=1');

const client = { id: '', type: 'client' };

/** Label/value boxes on the pet card that collide with each other or leave the card. */
const collisions = (page: Page) =>
  page.evaluate(() => {
    const cells = [...document.querySelectorAll<HTMLElement>('dl dt, dl dd')].filter(
      (e) => e.offsetWidth > 0,
    );
    // measure the drawn text, which is what spills, not only the element box
    const boxes = cells.map((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return { text: e.innerText, rects: [...range.getClientRects()], card: e.closest('dl')! };
    });
    const found: string[] = [];
    boxes.forEach((a, i) => {
      const card = a.card.getBoundingClientRect();
      if (a.rects.some((r) => r.right > card.right + 1 || r.left < card.left - 1))
        found.push(`outside card: ${a.text}`);
      for (const b of boxes.slice(i + 1))
        if (
          a.rects.some((r) =>
            b.rects.some(
              (s) =>
                r.left < s.right - 1 &&
                s.left < r.right - 1 &&
                r.top < s.bottom - 1 &&
                s.top < r.bottom - 1,
            ),
          )
        )
          found.push(`overlap: ${a.text} / ${b.text}`);
    });
    return found;
  });

test('defect 1: pet detail values do not collide, up to the longest values', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const tokens = await h.newClient(request);
  const long = await (
    await h.submit(request, tokens, {
      ...h.fields({
        name: 'W'.repeat(50),
        breed: 'M'.repeat(60),
        microchip: `${h.chip()}${'8'.repeat(30)}`.slice(0, 30),
        sterilised: 'false',
      }),
      vaccination: h.vaccination(),
    })
  ).json();
  const kasun = await clientLogin(request, 'kasun');
  for (const [who, session, id] of [
    ['seeded', kasun, 'seed-pet-00001'],
    ['long', tokens, long.pet.id],
  ] as const)
    for (const lang of ['en', 'si', 'ta'])
      for (const width of [320, 390, 767, 768, 900, 1023, 1024, 1280, 1440]) {
        const { context, page } = await open(browser, clientUrl, storage(session, client, lang), {
          width,
          height: 900,
        });
        await page.goto(`/pets/${id}`);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('dl dd').first()).toBeVisible();
        expect.soft(await collisions(page), `${who} ${lang} ${width}`).toEqual([]);
        expect
          .soft(await overflow(page), `${who} ${lang} ${width} overflow`)
          .toBeLessThanOrEqual(0);
        if (width === 768)
          await page.screenshot({ path: `${h.out}/fix1-${who}-${lang}-768.png`, fullPage: true });
        await context.close();
      }
});

test('defect 2: NUL bytes are a 400 everywhere and write nothing', async ({ request }) => {
  const tokens = await h.newClient(request);
  const before = h.stored();
  for (const path of [
    'client/applications/%00',
    'client/applications/%00/documents/x',
    'client/applications/x/documents/%00',
    'client/applications/a%00b',
    'client/applications?petId=%00',
    'client/applications?%00=1',
    'client/pets/%00',
  ]) {
    const res = await request.get(`${h.api}/${path}`, bearer(tokens));
    expect.soft(res.status(), path).toBe(400);
  }
  for (const key of ['name', 'breed', 'colour', 'microchip', 'city', 'district', 'submissionId']) {
    const res = await h.submit(request, tokens, {
      ...h.fields({ [key]: 'abc\u0000defgh' }),
      vaccination: h.vaccination(),
    });
    expect.soft(res.status(), key).toBe(400);
  }
  const otp = await request.post(`${h.api}/client/auth/otp/request`, {
    data: { email: 'qa\u0000@example.com' },
  });
  expect.soft(otp.status()).toBe(400);
  const login = await request.post(`${h.api}/admin/auth/login`, {
    data: { email: 'qa@example.com', password: 'a\u0000b-made-up' },
  });
  expect.soft(login.status()).toBe(400);
  expect(h.stored()).toEqual(before);
});

test('defect 3: application history has its own error', async ({ browser, request }) => {
  const tokens = await h.newClient(request);
  const made = await (
    await h.submit(request, tokens, { ...h.fields(), vaccination: h.vaccination() })
  ).json();
  const words = { en: /your applications/, si: /[\u0D80-\u0DFF]/, ta: /[\u0B80-\u0BFF]/ };
  for (const [lang, expected] of Object.entries(words)) {
    const { context, page } = await open(browser, clientUrl, storage(tokens, client, lang), {
      width: 390,
      height: 844,
    });
    await page.route('**/v1/client/applications?*', (r) => r.fulfill({ status: 500, json: {} }));
    await page.goto(`/pets/${made.pet.id}`);
    await expect(page.getByRole('alert')).toHaveText(expected);
    await expect(page.getByRole('alert')).not.toContainText(/pets|historyError/);
    await page.screenshot({ path: `${h.out}/fix3-history-error-${lang}.png`, fullPage: true });
    await context.close();
  }
});

for (const width of [390, 1440]) {
  test(`defect 4: browser Back and Forward keep the form at ${width}`, async ({
    browser,
    request,
  }) => {
    const t = ui.texts('en');
    const tokens = await h.newClient(request);
    const size = { width, height: 844 };
    const { context, page } = await open(browser, clientUrl, storage(tokens, client, 'en'), size);
    const microchip = h.chip();
    const chipBox = page.locator('input[name=microchip]');
    const step2 = page.getByRole('heading', { name: t.steps['2'].title });
    await page.goto('/home');
    await page.locator('a[href="/apply"]:visible').first().click();
    await ui.fillStep1(page, 'en', microchip);
    await ui.attach(page, t.photo.add.replace('{{name}}', 'Biscuit'), ui.INPUT.photo);
    await ui.next(page);
    await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
    await page.goBack();
    await expect(chipBox).toHaveValue(microchip);
    await expect(page.getByText('biscuit.png')).toBeVisible();
    await page.screenshot({ path: `${h.out}/fix4-after-back-${width}.png`, fullPage: true });
    await page.goForward();
    await expect(step2).toBeVisible();
    await expect(page.getByText('vaccination.pdf')).toBeVisible();
    // the in-page back button, then Back again, leaves the flow instead of bouncing
    await page.getByRole('button', { name: t.back }).click();
    await expect(chipBox).toHaveValue(microchip);
    await page.getByRole('button', { name: t.back }).click();
    await expect(page).toHaveURL(/\/home$/);
    // a reload empties the form, so it starts again at step 1
    await ui.toStep2(page, 'en', h.chip());
    await page.reload();
    await expect(page.locator('input[name=microchip]')).toHaveValue('');
    // submitting from step 2 still works after going back and forth
    await ui.fillStep1(page, 'en', h.chip());
    await ui.next(page);
    await page.goBack();
    await ui.next(page);
    await ui.attach(page, t.documents.vaccination, ui.INPUT.record);
    await ui.pay(page, 'en');
    await expect(page.getByRole('heading', { name: t.success.heading })).toBeVisible();
    await context.close();
  });
}
