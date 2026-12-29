import { test, expect } from '@playwright/test';
import { bearer } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';

test.skip(!process.env['QA_F4'], 'needs the docker compose stack; set QA_F4=1');
test.describe.configure({ mode: 'serial' });

test('concurrent decisions: exactly one wins', async ({ request }) => {
  test.setTimeout(180_000);
  const officer = await r.officer(request);
  const second = await r.officer(request);
  const owner = await h.newClient(request);
  const pairs = [
    ['approve', 'reject'],
    ['approve', 'approve'],
    ['approve', 'request-info'],
    ['request-info', 'request-info'],
    ['reject', 'reject'],
  ] as const;
  for (const [a, b] of pairs)
    for (let round = 0; round < 3; round += 1) {
      const app = await r.apply(request, owner);
      const [x, y] = await Promise.all([
        r.act(request, officer, app.id, a),
        r.act(request, second, app.id, b),
      ]);
      expect.soft([x.status(), y.status()].sort(), `${a}+${b} ${round}`).toEqual([200, 409]);
      const end = await r.read(request, officer, app.id);
      const winner = x.status() === 200 ? a : b;
      expect
        .soft(end.status)
        .toBe({ approve: 'APPROVED', reject: 'REJECTED', 'request-info': 'INFO_REQUIRED' }[winner]);
      expect.soft(end.infoRequests.length).toBe(winner === 'request-info' ? 1 : 0);
      expect.soft(!!end.pet.licenceNumber).toBe(winner === 'approve');
    }
});

test('concurrent responses, and a response racing a rejection', async ({ request }) => {
  test.setTimeout(120_000);
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  for (let round = 0; round < 3; round += 1) {
    const app = await r.apply(request, owner);
    const id = await r.ask(request, officer, app.id);
    const files = h.stored().length;
    const [x, y] = await Promise.all([
      r.respond(request, owner, app.id, id),
      r.respond(request, owner, app.id, id),
    ]);
    expect.soft([x.status(), y.status()].sort()).toEqual([200, 409]);
    expect.soft(h.stored().length - files, 'loser leaves no file').toBe(1);
    expect.soft((await r.read(request, officer, app.id)).documents.length).toBe(2);
    // the old request id cannot answer a newer request
    await r.ask(request, officer, app.id);
    expect.soft((await r.respond(request, owner, app.id, id)).status(), 'stale id').toBe(409);
  }
  for (let round = 0; round < 3; round += 1) {
    const app = await r.apply(request, owner);
    const id = await r.ask(request, officer, app.id);
    const [x, y] = await Promise.all([
      r.respond(request, owner, app.id, id),
      r.act(request, officer, app.id, 'reject'),
    ]);
    expect.soft(y.status()).toBe(200);
    expect.soft([200, 409]).toContain(x.status());
    expect.soft((await r.read(request, officer, app.id)).status).toBe('REJECTED');
  }
});

test('overdue requests close whichever read or action comes first', async ({ request }) => {
  test.setTimeout(120_000);
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const make = async () => {
    const app = await r.apply(request, owner);
    const requestId = await r.ask(request, officer, app.id);
    r.expire(app.id);
    return { ...app, requestId };
  };
  let app = await make();
  const files = h.stored().length;
  expect
    .soft((await r.respond(request, owner, app.id, app.requestId)).status(), 'respond first')
    .toBe(409);
  expect.soft(h.stored().length).toBe(files);
  expect.soft((await r.read(request, officer, app.id)).status).toBe('CLOSED');
  app = await make();
  expect.soft((await r.act(request, officer, app.id, 'reject')).status(), 'reject first').toBe(409);
  app = await make();
  const seen = await (await request.get(r.mine(app.id), bearer(owner))).json();
  expect.soft(seen.status).toBe('CLOSED');
  expect.soft(seen.decidedAt).toBeTruthy();
  app = await make();
  const closed = await (
    await request.get(`${r.admin()}?status=CLOSED&search=${app.number}`, bearer(officer))
  ).json();
  expect.soft(closed.data.map((a: { id: string }) => a.id)).toEqual([app.id]);
  expect.soft((await r.read(request, officer, app.id)).decidedBy).toBeNull();
  app = await make();
  const list = await (
    await request.get(`${r.api}/client/applications?petId=${app.pet.id}`, bearer(owner))
  ).json();
  expect.soft(list.data[0].status).toBe('CLOSED');
});

test('reapply only after rejected or closed', async ({ request }) => {
  test.setTimeout(120_000);
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  const other = await h.newClient(request);
  const microchip = h.chip();
  const again = (who = owner, name = 'Qa Again') =>
    h.submit(request, who, { ...h.fields({ microchip, name }), vaccination: h.vaccination() });
  const first = await r.apply(request, owner, { microchip });
  expect.soft((await again()).status(), 'pending').toBe(409);
  const requestId = await r.ask(request, officer, first.id);
  expect.soft((await again()).status(), 'info required').toBe(409);
  r.expire(first.id);
  expect(requestId).toBeTruthy();
  expect.soft((await again(other)).status(), 'other client, closed').toBe(409);
  const second = await again(owner, 'Qa Second');
  expect(second.status(), 'closed: reapply').toBe(201);
  const b = await second.json();
  expect.soft(b.pet.id).toBe(first.pet.id);
  await r.act(request, officer, b.id, 'reject');
  expect.soft((await again(other)).status(), 'other client, rejected').toBe(409);
  const third = await again(owner, 'Qa Third');
  expect(third.status(), 'rejected: reapply').toBe(201);
  const c = await third.json();
  expect((await r.act(request, officer, c.id, 'approve')).status()).toBe(200);
  expect.soft((await again()).status(), 'licensed').toBe(409);
  const old = await r.read(request, officer, b.id);
  expect.soft(old.status).toBe('REJECTED');
});

test('approve issues the licence with the right expiry', async ({ request }) => {
  const officer = await r.officer(request);
  const owner = await h.newClient(request);
  for (const [licenceType, years] of [
    ['ONE_YEAR', 1],
    ['THREE_YEAR', 3],
  ] as const) {
    const app = await r.apply(request, owner, { licenceType });
    await r.act(request, officer, app.id, 'approve');
    const pet = await (
      await request.get(`${r.api}/client/pets/${app.pet.id}`, bearer(owner))
    ).json();
    expect.soft(pet.status).toBe('ACTIVE');
    expect.soft(pet.licenceNumber).toMatch(/^PL-LIC-\d{4}-\d{5}$/);
    const issued = new Date(pet.licenceIssuedAt);
    issued.setUTCFullYear(issued.getUTCFullYear() + years);
    expect.soft(pet.licenceExpiresAt.slice(0, 10)).toBe(issued.toISOString().slice(0, 10));
    const done = await r.read(request, officer, app.id);
    expect.soft(done.decidedBy?.name).toBeTruthy();
    expect.soft(done.decidedAt).toBeTruthy();
  }
});
