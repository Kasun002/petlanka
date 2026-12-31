import { expect, test } from '@playwright/test';
import { adminLogin, bearer, sql } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';
import * as r from './f4-review.helpers';
import { about, notes } from './f7.helpers';
import {
  applications,
  assign,
  cleanUp,
  ownSubmitBudget,
  staff,
  users,
  type Staff,
} from '../admin/f5-assign.helpers';

test.skip(!process.env['QA_F7'], 'needs the docker compose stack; set QA_F7=1');
test.describe.configure({ mode: 'serial', timeout: 120_000 });
ownSubmitBudget();
test.afterAll(async ({ request }) => cleanUp(request));

test('each event reaches the right people once; reviewers see only their own', async ({
  request,
}) => {
  const boss = await adminLogin(request);
  const manager = await staff(request, 'ADMIN');
  const rev = await staff(request, 'MODERATOR');
  const rev2 = await staff(request, 'MODERATOR');
  const stranger = await h.newClient(request);
  const { owner, list } = await applications(request, 4);
  const [a, b, c, d] = list as [(typeof list)[0], ...typeof list];
  const admins = (who: Staff, id: string) => about(request, 'admin', who, id);
  const client = (id: string) => about(request, 'client', owner, id);

  expect(await client(a.id)).toEqual(['APPLICATION_SUBMITTED']);
  expect(await about(request, 'admin', boss, a.id)).toEqual(['APPLICATION_SUBMITTED']);
  expect(await admins(manager, a.id)).toEqual(['APPLICATION_SUBMITTED']);
  expect((await notes(request, 'admin', rev)).total).toBe(0);
  expect((await notes(request, 'client', stranger)).total).toBe(0);

  // assignment: only the assignee, and not when they assign themselves
  expect((await assign(request, manager, [[a.id, rev.id, null]])).status()).toBe(200);
  expect((await assign(request, manager, [[b!.id, manager.id, null]])).status()).toBe(200);
  expect(await admins(rev, a.id)).toEqual(['APPLICATION_ASSIGNED']);
  expect(await admins(manager, b!.id)).toEqual(['APPLICATION_SUBMITTED']);
  expect(await admins(rev2, a.id)).toEqual([]);

  // reassignment removes the old reviewer's view of it, count and mark-read included
  const old = (await notes(request, 'admin', rev)).data[0]!;
  expect((await assign(request, manager, [[a.id, rev2.id, rev.id]])).status()).toBe(200);
  const gone = await notes(request, 'admin', rev);
  expect([gone.total, gone.unread]).toEqual([0, 0]);
  const read = await request.post(`${h.api}/admin/notifications/${old.id}/read`, bearer(rev));
  expect(read.status()).toBe(404);
  expect(await admins(rev2, a.id)).toEqual(['APPLICATION_ASSIGNED']);

  // request info, approve, reject, closed
  await r.ask(request, rev2, a.id);
  expect(await client(a.id)).toEqual(['INFO_REQUESTED', 'APPLICATION_SUBMITTED']);
  expect((await r.act(request, manager, b!.id, 'approve')).status()).toBe(200);
  expect(await client(b!.id)).toEqual(['APPLICATION_APPROVED', 'APPLICATION_SUBMITTED']);
  expect((await r.act(request, boss, c!.id, 'reject')).status()).toBe(200);
  expect(await client(c!.id)).toEqual(['APPLICATION_REJECTED', 'APPLICATION_SUBMITTED']);
  await r.ask(request, boss, d!.id);
  r.expire(d!.id);
  await Promise.all(Array.from({ length: 8 }, () => notes(request, 'client', owner)));
  expect(await client(d!.id)).toEqual([
    'APPLICATION_CLOSED',
    'INFO_REQUESTED',
    'APPLICATION_SUBMITTED',
  ]);

  // deactivating the assignee tells the assigners, not the reviewer
  const off = await request.post(`${users}/${rev2.id}/deactivate`, bearer(boss));
  expect(off.ok()).toBeTruthy();
  expect((await admins(manager, a.id)).filter((t) => t === 'ASSIGNMENT_NEEDED')).toHaveLength(1);
  expect(await about(request, 'admin', boss, a.id)).toContain('ASSIGNMENT_NEEDED');

  // nothing but ids, pet name and number travels
  const one = (await notes(request, 'admin', manager)).data[0]!;
  expect(Object.keys(one).sort()).toEqual(
    ['application', 'createdAt', 'expiresAt', 'id', 'pet', 'read', 'type'].sort(),
  );
  expect(Object.keys(one.pet).sort()).toEqual(['id', 'name']);
});

test('licence expiring: owner and assigners once under parallel reads, within 30 days', async ({
  request,
}) => {
  const boss = await adminLogin(request);
  const manager = await staff(request, 'ADMIN');
  const rev = await staff(request, 'MODERATOR');
  const stranger = await h.newClient(request);
  const { owner, list } = await applications(request, 2);
  const [near, far] = list;
  for (const app of list)
    expect((await r.act(request, boss, app.id, 'approve')).status()).toBe(200);
  const set = (id: string, days: number) =>
    sql(`update "Pet" set "licenceExpiresAt" = current_date + ${days} where id = '${id}'`);
  set(near!.pet.id, 10);
  set(far!.pet.id, 40);
  await Promise.all([
    ...Array.from({ length: 6 }, () => notes(request, 'client', owner)),
    ...Array.from({ length: 6 }, () => notes(request, 'admin', manager)),
  ]);
  expect(await about(request, 'client', owner, near!.pet.id)).toEqual(['LICENCE_EXPIRING']);
  expect(await about(request, 'admin', manager, near!.pet.id)).toEqual(['LICENCE_EXPIRING']);
  expect(await about(request, 'client', owner, far!.pet.id)).toEqual([]);
  expect(await about(request, 'admin', rev, near!.pet.id)).toEqual([]);
  expect(await about(request, 'client', stranger, near!.pet.id)).toEqual([]);

  // an admin who is demoted to reviewer keeps expiry notices (recorded, see handoff)
  const demote = await request.patch(`${users}/${manager.id}`, {
    ...bearer(boss),
    data: { role: 'MODERATOR' },
  });
  expect(demote.ok(), await demote.text()).toBeTruthy();
  const again = await request.post(`${h.api}/admin/auth/login`, {
    data: { email: manager.email, password: manager.password },
  });
  const demoted = await again.json();
  const left = await notes(request, 'admin', demoted);
  const pet = await request.get(`${h.api}/admin/pets/${near!.pet.id}`, bearer(demoted));
  console.log(
    'demoted to reviewer sees:',
    [...new Set(left.data.map((n) => n.type))],
    'pet route',
    pet.status(),
  );
});

test('parallel actions make one notice; read state persists and is private', async ({
  request,
}) => {
  const boss = await adminLogin(request);
  const manager = await staff(request, 'ADMIN');
  const rev = await staff(request, 'MODERATOR');
  const owner = await h.newClient(request);
  const other = await h.newClient(request);
  const data = { ...h.fields({ name: 'Qa Twin' }), vaccination: h.vaccination() };
  const sent = await Promise.all(Array.from({ length: 5 }, () => h.submit(request, owner, data)));
  const ids = new Set<string>();
  for (const res of sent) if (res.ok()) ids.add((await res.json()).id);
  expect(ids.size).toBe(1);
  const id = [...ids][0]!;
  expect(await about(request, 'client', owner, id)).toEqual(['APPLICATION_SUBMITTED']);
  expect(await about(request, 'admin', manager, id)).toEqual(['APPLICATION_SUBMITTED']);

  const assigns = await Promise.all(
    Array.from({ length: 5 }, () => assign(request, manager, [[id, rev.id, null]])),
  );
  console.log(
    'parallel assign',
    assigns.map((x) => x.status()),
  );
  expect(await about(request, 'admin', rev, id)).toEqual(['APPLICATION_ASSIGNED']);
  await Promise.all(Array.from({ length: 5 }, () => r.act(request, rev, id, 'request-info')));
  expect((await about(request, 'client', owner, id)).filter((t) => t === 'INFO_REQUESTED')).toEqual(
    ['INFO_REQUESTED'],
  );
  await Promise.all(Array.from({ length: 5 }, () => r.act(request, boss, id, 'reject')));
  expect(
    (await about(request, 'client', owner, id)).filter((t) => t === 'APPLICATION_REJECTED'),
  ).toHaveLength(1);

  // read state
  const list = await notes(request, 'client', owner);
  expect([list.total, list.unread]).toEqual([3, 3]);
  expect((await notes(request, 'client', owner, 'limit=1')).unread).toBe(3);
  const first = list.data[0]!.id;
  const mark = (t: typeof owner, side = 'client', what = `${first}/read`) =>
    request.post(`${h.api}/${side}/notifications/${what}`, bearer(t));
  expect((await mark(other)).status()).toBe(404);
  expect((await mark(boss, 'admin')).status()).toBe(404);
  expect((await mark(boss)).status()).toBe(403);
  expect((await mark(owner, 'admin')).status()).toBe(403);
  expect((await request.get(`${h.api}/client/notifications`)).status()).toBe(401);
  expect((await request.get(`${h.api}/admin/notifications`)).status()).toBe(401);
  for (const bad of ['limit=51', 'limit=0', 'page=0', 'page=x'])
    expect(
      (await request.get(`${h.api}/client/notifications?${bad}`, bearer(owner))).status(),
      bad,
    ).toBe(400);
  expect((await mark(owner)).status()).toBe(204);
  expect((await mark(owner)).status()).toBe(204);
  expect((await notes(request, 'client', owner)).unread).toBe(2);
  const staffBefore = (await notes(request, 'admin', manager)).unread;
  expect((await mark(other, 'client', 'read-all')).status()).toBe(204);
  expect((await notes(request, 'client', owner)).unread).toBe(2);
  expect((await mark(owner, 'client', 'read-all')).status()).toBe(204);
  const done = await notes(request, 'client', owner);
  expect([done.total, done.unread, done.data.every((n) => n.read)]).toEqual([3, 0, true]);
  expect((await notes(request, 'admin', manager)).unread).toBe(staffBefore);
});
