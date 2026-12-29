import { test, expect } from '@playwright/test';
import { bearer } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');
test.describe.configure({ mode: 'serial' });

const SECRET = 'INTERNAL-NOTE-SENTINEL-7731';

test('authorization and ownership', async ({ request }) => {
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const other = await h.newClient(request);
  const app = await r.apply(request, owner);
  const doc = (await r.read(request, officer, app.id)).documents[0].id;
  const routes: [string, string][] = [
    ['get', r.admin()],
    ['get', r.admin(app.id)],
    ['get', r.admin(app.id, `/documents/${doc}`)],
    ['post', r.admin(app.id, '/approve')],
    ['post', r.admin(app.id, '/reject')],
    ['post', r.admin(app.id, '/request-info')],
    ['put', r.admin(app.id, '/notes')],
  ];
  for (const [method, url] of routes) {
    const m = method as 'get' | 'post' | 'put';
    expect.soft((await request[m](url, bearer(owner))).status(), `client ${url}`).toBe(403);
    expect.soft((await request[m](url)).status(), `anon ${url}`).toBe(401);
  }
  for (const action of ['approve', 'reject', 'request-info'] as const)
    expect.soft((await r.act(request, officer, 'nope404', action)).status(), action).toBe(404);
  expect.soft((await request.get(r.admin('nope404'), bearer(officer))).status()).toBe(404);
  const notes = { ...bearer(officer), data: { notes: 'x' } };
  expect.soft((await request.put(r.admin('nope404', '/notes'), notes)).status()).toBe(404);

  const second = await r.apply(request, owner);
  expect
    .soft((await request.get(r.admin(second.id, `/documents/${doc}`), bearer(officer))).status())
    .toBe(404);

  const requestId = await r.ask(request, officer, app.id);
  for (const url of [r.mine(app.id), r.mine(app.id, `/documents/${doc}`)])
    expect.soft((await request.get(url, bearer(other))).status(), url).toBe(404);
  expect.soft((await r.respond(request, other, app.id, requestId)).status()).toBe(404);
  const list = await (
    await request.get(`${r.api}/client/applications?petId=${app.pet.id}`, bearer(other))
  ).json();
  expect.soft(list.data).toEqual([]);
  expect((await r.read(request, officer, app.id)).status).toBe('INFO_REQUIRED');
});

test('review notes and officer identity never reach the client', async ({ request }) => {
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const app = await r.apply(request, owner);
  const saved = await request.put(r.admin(app.id, '/notes'), {
    ...bearer(officer),
    data: { notes: SECRET },
  });
  expect((await saved.json()).reviewNotes).toBe(SECRET);
  const bodies: string[] = [];
  const grab = async (url: string) =>
    bodies.push(await (await request.get(url, bearer(owner))).text());
  const requestId = await r.ask(request, officer, app.id);
  await grab(r.mine(app.id));
  bodies.push(await (await r.respond(request, owner, app.id, requestId)).text());
  await r.act(request, officer, app.id, 'approve');
  for (const url of [
    r.mine(app.id),
    `${r.api}/client/applications`,
    `${r.api}/client/pets`,
    `${r.api}/client/pets/${app.pet.id}`,
  ])
    await grab(url);
  for (const body of bodies) {
    expect.soft(body).not.toContain(SECRET);
    expect.soft(body).not.toMatch(/reviewNotes|decidedBy|storedName|createdById/);
  }
});

test('invalid transitions are 409 and change nothing', async ({ request }) => {
  test.setTimeout(120_000);
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  for (const state of ['APPROVED', 'REJECTED', 'CLOSED', 'INFO_REQUIRED'] as const) {
    const app = await r.apply(request, owner);
    let requestId = 'none';
    if (state === 'APPROVED')
      expect((await r.act(request, officer, app.id, 'approve')).status()).toBe(200);
    if (state === 'REJECTED')
      expect((await r.act(request, officer, app.id, 'reject')).status()).toBe(200);
    if (state === 'CLOSED' || state === 'INFO_REQUIRED')
      requestId = await r.ask(request, officer, app.id);
    if (state === 'CLOSED') r.expire(app.id);
    const before = await r.read(request, officer, app.id);
    expect(before.status).toBe(state);
    const actions =
      state === 'INFO_REQUIRED'
        ? (['approve', 'request-info'] as const)
        : (['approve', 'reject', 'request-info'] as const);
    for (const action of actions) {
      const res = await r.act(request, officer, app.id, action);
      expect.soft(res.status(), `${state} ${action}`).toBe(409);
      expect.soft(await res.text()).not.toMatch(/prisma|stack/i);
    }
    if (state !== 'INFO_REQUIRED')
      expect
        .soft((await r.respond(request, owner, app.id, requestId)).status(), `${state} respond`)
        .toBe(409);
    const after = await r.read(request, officer, app.id);
    expect.soft(after).toMatchObject({
      status: before.status,
      decidedAt: before.decidedAt,
      rejectionReason: before.rejectionReason,
    });
    expect.soft(after.infoRequests.length).toBe(before.infoRequests.length);
  }
});
