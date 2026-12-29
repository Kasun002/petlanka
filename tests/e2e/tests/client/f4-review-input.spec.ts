import { test, expect } from '@playwright/test';
import { bearer } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');
test.describe.configure({ mode: 'serial' });

test('input validation on decisions', async ({ request }) => {
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const app = await r.apply(request, owner);
  const bad: [string, object][] = [
    ['reject', {}],
    ['reject', { reason: '   ' }],
    ['reject', { reason: 'x'.repeat(501) }],
    ['reject', { reason: 'ok', status: 'APPROVED' }],
    ['request-info', { ...r.INFO, documents: [], questions: [] }],
    ['request-info', { ...r.INFO, documents: ['PET_PHOTO', 'PET_PHOTO'] }],
    ['request-info', { ...r.INFO, documents: ['PHOTO'] }],
    ['request-info', { ...r.INFO, questions: Array.from({ length: 6 }, (_, i) => `q${i}`) }],
    ['request-info', { ...r.INFO, questions: ['x'.repeat(201)] }],
    ['request-info', { ...r.INFO, questions: ['  '] }],
    ['request-info', { ...r.INFO, message: 'x'.repeat(1001) }],
    ['request-info', { ...r.INFO, deadlineDays: 1 }],
    ['request-info', { ...r.INFO, deadlineDays: '7' }],
  ];
  for (const [action, data] of bad) {
    const res = await r.act(request, officer, app.id, action as 'reject', data);
    expect.soft(res.status(), `${action} ${JSON.stringify(data).slice(0, 80)}`).toBe(400);
  }
  const notes = (n: string) =>
    request.put(r.admin(app.id, '/notes'), { ...bearer(officer), data: { notes: n } });
  expect.soft((await notes('x'.repeat(2001))).status()).toBe(400);
  expect.soft((await notes('a\u0000b')).status()).toBe(400);
  for (const q of [
    'limit=51',
    'page=0',
    'status=NOPE',
    'district=Nowhere',
    `search=${'x'.repeat(101)}`,
    'search=%00',
  ])
    expect.soft((await request.get(`${r.admin()}?${q}`, bearer(officer))).status(), q).toBe(400);
  for (const q of ['search=%25', 'search=_', "search='%3Bdrop", 'search=999999999', 'page=100000'])
    expect.soft((await request.get(`${r.admin()}?${q}`, bearer(officer))).status(), q).toBe(200);
  expect((await r.read(request, officer, app.id)).status).toBe('PENDING');
});

test('upload checks on the response, and downloads are attachments', async ({ request }) => {
  test.setTimeout(120_000);
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const app = await r.apply(request, owner);
  const id = await r.ask(request, officer, app.id, {
    ...r.INFO,
    documents: ['PET_PHOTO', 'ADDRESS_PROOF'],
  });
  const html = Buffer.from('<html><script>alert(1)</script></html>');
  const photo = h.part('p.png', 'image/png', h.png());
  const proof = h.part('a.pdf', 'application/pdf', h.pdf());
  const good = { PET_PHOTO: photo, ADDRESS_PROOF: proof, answers: 'Yes' };
  const cases: [string, Record<string, ReturnType<typeof h.part> | string>, number][] = [
    ['missing file', { PET_PHOTO: photo, answers: 'Yes' }, 400],
    ['extra file', { ...good, STERILISATION_PROOF: proof }, 400],
    ['unknown field', { ...good, OTHER: proof }, 400],
    ['html as pdf', { ...good, ADDRESS_PROOF: h.part('a.pdf', 'application/pdf', html) }, 400],
    ['pdf as photo', { ...good, PET_PHOTO: h.part('p.png', 'image/png', h.pdf()) }, 400],
    ['empty', { ...good, ADDRESS_PROOF: h.part('a.pdf', 'application/pdf', Buffer.alloc(0)) }, 400],
    [
      'too large',
      { ...good, ADDRESS_PROOF: h.part('a.pdf', 'application/pdf', h.pdf(h.MB4)) },
      413,
    ],
    ['no answer', { PET_PHOTO: photo, ADDRESS_PROOF: proof }, 400],
    ['blank answer', { ...good, answers: '  ' }, 400],
    ['long answer', { ...good, answers: 'x'.repeat(501) }, 400],
  ];
  const files = h.stored().length;
  for (const [name, body, status] of cases)
    expect.soft((await r.respond(request, owner, app.id, id, body)).status(), name).toBe(status);
  expect.soft(h.stored().length, 'nothing stored').toBe(files);
  // a %PDF- file holding HTML passes the content check, so it must only ever download
  const trick = Buffer.concat([Buffer.from('%PDF-1.4\n'), html]);
  const ok = await r.respond(request, owner, app.id, id, {
    ...good,
    ADDRESS_PROOF: h.part('../../evil.html', 'text/html', trick),
    answers: 'අ'.repeat(500),
  });
  expect(ok.status(), await ok.text()).toBe(200);
  const full = await r.read(request, officer, app.id);
  for (const doc of full.documents) {
    for (const [url, who] of [
      [r.admin(app.id, `/documents/${doc.id}`), officer],
      [r.mine(app.id, `/documents/${doc.id}`), owner],
    ] as const) {
      const res = await request.get(url, bearer(who));
      expect.soft(res.status()).toBe(200);
      const headers = res.headers();
      expect
        .soft(headers['content-disposition'])
        .toMatch(/^attachment; filename="[0-9a-f-]{36}\.(jpg|png|pdf)"$/);
      expect.soft(headers['x-content-type-options']).toBe('nosniff');
      expect.soft(headers['content-type']).not.toContain('html');
    }
    expect.soft((await request.get(r.admin(app.id, `/documents/${doc.id}`))).status()).toBe(401);
  }
});
