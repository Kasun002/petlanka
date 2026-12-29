import { test, expect, type Page } from '@playwright/test';
import { adminUrl, bearer, clientUrl, open, storage } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');

const WIDTHS = [320, 390, 768, 820, 1024, 1280, 1440];
const LANGS = ['en', 'si', 'ta'];
const long = (c: string, n: number) => c.repeat(n);

/** Elements that leave the viewport or cut their text off; the table scroller and drawer are meant to. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const found = new Set<string>();
    for (const e of document.querySelectorAll<HTMLElement>('body *')) {
      if (e.closest('aside, .overflow-x-auto, .sr-only, svg, select')) continue;
      const box = e.getBoundingClientRect();
      if (box.width <= 1 || !box.height) continue;
      const name = `${e.tagName}.${String(e.className).slice(0, 50)} "${e.textContent?.slice(0, 25)}"`;
      if (box.right > innerWidth + 1 || box.left < -1) found.add(`outside: ${name}`);
      const style = getComputedStyle(e);
      if (
        style.overflowX === 'hidden' &&
        style.textOverflow !== 'ellipsis' &&
        e.scrollWidth > e.clientWidth + 1
      )
        found.add(`cut: ${name}`);
    }
    // text that spills out of its own box without moving the box
    for (const e of document.querySelectorAll<HTMLElement>('main *')) {
      if (e.closest('.overflow-x-auto, .sr-only, svg, select, textarea')) continue;
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
      const range = document.createRange();
      range.selectNodeContents(e);
      const box = e.getBoundingClientRect();
      if (box.width > 1 && range.getBoundingClientRect().right > box.right + 2)
        found.add(`spills: ${e.tagName} "${e.textContent?.slice(0, 40)}"`);
    }
    const main = document.querySelector('main');
    if (main && main.scrollWidth > main.clientWidth + 1) {
      const wide = [...main.querySelectorAll<HTMLElement>('*')].filter(
        (e) =>
          !e.closest('.overflow-x-auto, .sr-only') &&
          e.getBoundingClientRect().right > main.getBoundingClientRect().right + 1,
      );
      found.add(
        `main scrolls sideways ${main.scrollWidth - main.clientWidth}: ${wide
          .slice(0, 3)
          .map((e) => `${e.tagName}.${e.className}`)
          .join(' | ')}`,
      );
    }
    if (document.documentElement.scrollWidth > innerWidth) found.add('page scrolls sideways');
    return [...found].slice(0, 6).join(' ;; ');
  });

test('long unbroken text at 320 to 1440 in en, si, ta', async ({ browser, request }) => {
  test.setTimeout(600_000);
  const officer = await r.officer(request);
  const owner = await h.newClient(request, false);
  const nic = `1991${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const registered = await request.post(`${h.api}/client/auth/register`, {
    ...bearer(owner),
    data: {
      fullName: long('N', 80),
      nic,
      province: 'Western',
      district: 'Colombo',
      city: 'Colombo 1',
      streetAddress: long('S', 100),
    },
  });
  expect(registered.status(), await registered.text()).toBe(201);
  const make = () =>
    r.apply(request, owner, { name: long('W', 50), breed: long('B', 60), colour: long('C', 40) });
  const ask = (id: string) =>
    r.ask(request, officer, id, {
      documents: ['MICROCHIP_CERTIFICATE', 'STERILISATION_PROOF', 'ADDRESS_PROOF', 'PET_PHOTO'],
      questions: [long('Q', 200), long('P', 200)],
      message: long('M', 1000),
      deadlineDays: 14,
    });

  const pending = await make();
  await request.put(r.admin(pending.id, '/notes'), {
    ...bearer(officer),
    data: { notes: long('T', 2000) },
  });
  const waiting = await make();
  await ask(waiting.id);
  const answered = await make();
  const png = h.part('a.png', 'image/png', h.png());
  const form = new FormData();
  form.append('requestId', await ask(answered.id));
  for (const answer of [long('A', 500), long('a', 500)]) form.append('answers', answer);
  for (const code of ['MICROCHIP_CERTIFICATE', 'STERILISATION_PROOF', 'ADDRESS_PROOF', 'PET_PHOTO'])
    form.append(code, new Blob([h.png()], { type: 'image/png' }), 'a.png');
  const res = await request.post(r.mine(answered.id, '/response'), {
    ...bearer(owner),
    multipart: form,
  });
  expect(res.status(), await res.text()).toBe(200);
  const rejected = await make();
  await r.act(request, officer, rejected.id, 'reject', { reason: long('R', 500) });
  const approved = await make();
  await r.act(request, officer, approved.id, 'approve');
  const closed = await make();
  await ask(closed.id);
  r.expire(closed.id);

  for (const lang of LANGS) {
    const client = await open(browser, clientUrl, storage(owner, { id: '', type: 'client' }, lang));
    const adm = await open(browser, adminUrl, storage(officer, officer.admin, lang));
    const screens: [string, Page, string, ((p: Page) => Promise<unknown>)?][] = [
      ['c-pet', client.page, `/pets/${waiting.pet.id}`],
      ['c-detail-waiting', client.page, `/applications/${waiting.id}`],
      ['c-detail-answered', client.page, `/applications/${answered.id}`],
      ['c-detail-rejected', client.page, `/applications/${rejected.id}`],
      ['c-detail-approved', client.page, `/applications/${approved.id}`],
      ['c-detail-closed', client.page, `/applications/${closed.id}`],
      [
        'c-respond',
        client.page,
        `/applications/${waiting.id}/respond`,
        async (p) => {
          await p
            .locator('input[type=file]')
            .first()
            .setInputFiles({ ...png, name: `${long('f', 120)}.png` });
          await p.locator('form button[type=submit]').click();
        },
      ],
      ['a-list', adm.page, '/applications', (p) => p.locator('input').first().fill(long('N', 80))],
      ['a-review-pending', adm.page, `/applications/${pending.id}`],
      ['a-review-answered', adm.page, `/applications/${answered.id}`],
      ['a-review-rejected', adm.page, `/applications/${rejected.id}`],
      ['a-review-approved', adm.page, `/applications/${approved.id}`],
      [
        'a-request',
        adm.page,
        `/applications/${pending.id}/request-info`,
        async (p) => {
          await p.locator('input[type=checkbox]').first().check();
          await p.locator('button.border-dashed').click();
          await p.locator('li input').fill(long('Q', 200));
        },
      ],
      [
        'a-approve-modal',
        adm.page,
        `/applications/${pending.id}`,
        (p) => p.locator('button.bg-primary.text-white').last().click(),
      ],
      [
        'a-reject-modal',
        adm.page,
        `/applications/${pending.id}`,
        async (p) => {
          await p.locator('button[class*="FBE9E7"]').click();
          await p.locator('textarea[autofocus], .fixed textarea').fill(long('R', 500));
        },
      ],
    ];
    for (const [name, page, url, prepare] of screens) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await prepare?.(page);
      await page.waitForLoadState('networkidle');
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(150);
        expect.soft(await broken(page), `${name} ${lang} ${width}`).toBe('');
        if ([320, 768, 1440].includes(width))
          await page.screenshot({
            path: `${r.out}/long/${name}-${lang}-${width}.png`,
            fullPage: true,
          });
      }
      const text = await page.locator('body').innerText();
      expect
        .soft(text, `${name} ${lang} raw keys`)
        .not.toMatch(
          /\b(applications|documents|errors|decision|request|licence|history|notes)\.[a-zA-Z_]+/,
        );
    }
    expect.soft([...client.seen, ...adm.seen], `console ${lang}`).toEqual([]);
    await client.context.close();
    await adm.context.close();
  }
});
