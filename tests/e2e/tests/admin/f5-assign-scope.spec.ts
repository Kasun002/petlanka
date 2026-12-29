import { test, expect } from '@playwright/test';
import * as f from './f5-assign.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
f.ownSubmitBudget();
test.describe.configure({ mode: 'serial' });
test.afterAll(async ({ request }) => f.cleanUp(request));

const app = (id = '', rest = '') => `${f.api}/admin/applications${id && `/${id}`}${rest}`;

test('a reviewer reaches only their own applications', async ({ request }) => {
  test.setTimeout(90_000);
  const sa = await f.seed(request);
  const one = await f.staff(request, 'MODERATOR');
  const two = await f.staff(request, 'MODERATOR');
  const { owner, list } = await f.applications(request, 3);
  const [mine, theirs, free] = list as [(typeof list)[0], (typeof list)[0], (typeof list)[0]];
  const res = await f.assign(request, sa, [
    [mine.id, one.id, null],
    [theirs.id, two.id, null],
  ]);
  expect(res.status(), await res.text()).toBe(200);
  const doc = async (id: string) => (await f.r.read(request, sa, id)).documents[0].id as string;
  const theirDoc = await doc(theirs.id);
  const myDoc = await doc(mine.id);

  for (const q of ['', `?assignee=${two.id}`, '?assignee=unassigned', `?search=${theirs.number}`]) {
    const body = await (await request.get(app() + q, f.bearer(one))).json();
    const ids = body.data.map((a: { id: string }) => a.id);
    expect(ids, q).toEqual(q === '' ? [mine.id] : []);
    const count = Object.values(body.counts as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(count, `counts ${q}`).toBe(q === '' ? 1 : 0);
  }
  const reason = { reason: 'Made-up reason' };
  for (const other of [theirs, free]) {
    const tries = [
      await request.get(app(other.id), f.bearer(one)),
      await request.get(app(other.id, `/documents/${theirDoc}`), f.bearer(one)),
      await request.post(app(other.id, '/approve'), f.bearer(one)),
      await request.post(app(other.id, '/reject'), { ...f.bearer(one), data: reason }),
      await request.post(app(other.id, '/request-info'), { ...f.bearer(one), data: f.r.INFO }),
      await request.put(app(other.id, '/notes'), { ...f.bearer(one), data: { notes: 'sneak' } }),
    ];
    expect(tries.map((t) => t.status())).toEqual([404, 404, 404, 404, 404, 404]);
    const after = await f.r.read(request, sa, other.id);
    expect([after.status, after.reviewNotes]).toEqual(['PENDING', null]);
  }
  // another application's document under my own id
  const swap = await request.get(app(mine.id, `/documents/${theirDoc}`), f.bearer(one));
  expect(swap.status()).toBe(404);
  const own = await request.get(app(mine.id, `/documents/${myDoc}`), f.bearer(one));
  expect(own.status()).toBe(200);
  expect(
    (
      await request.put(app(mine.id, '/notes'), { ...f.bearer(one), data: { notes: 'ok' } })
    ).status(),
  ).toBe(200);
  // reassigned away: everything stops at once, without signing in again
  expect((await f.assign(request, sa, [[mine.id, two.id, one.id]])).status()).toBe(200);
  expect((await request.get(app(mine.id), f.bearer(one))).status()).toBe(404);
  expect((await request.post(app(mine.id, '/approve'), f.bearer(one))).status()).toBe(404);
  expect((await request.get(app(mine.id, `/documents/${myDoc}`), f.bearer(one))).status()).toBe(
    404,
  );
  expect((await request.post(app(mine.id, '/approve'), f.bearer(two))).status()).toBe(200);
  // the client sees nothing about who handles it
  const seen = await (await request.get(f.r.mine(theirs.id), f.bearer(owner))).text();
  expect(seen).not.toMatch(/assignee|reviewNotes/);
});

test('assignment rules and eligibility', async ({ request }) => {
  test.setTimeout(90_000);
  const sa = await f.seed(request);
  const manager = await f.staff(request, 'ADMIN');
  const gone = await f.staff(request, 'MODERATOR');
  await request.post(`${f.users}/${gone.id}/deactivate`, f.bearer(sa));
  const { list } = await f.applications(request, 3);
  const [a, b, c] = list.map((x) => x.id) as [string, string, string];
  const status = async (items: Parameters<typeof f.assign>[2]) =>
    (await f.assign(request, manager, items)).status();

  expect(await status([[a, gone.id, null]]), 'inactive').toBe(400);
  expect(await status([[a, 'nobody', null]]), 'unknown assignee').toBe(400);
  expect(await status([['nothing', manager.id, null]]), 'unknown application').toBe(404);
  expect(await status([[a, manager.id, 'wrong']]), 'stale').toBe(409);
  expect(
    await status([
      [b, manager.id, null],
      [c, manager.id, 'wrong'],
    ]),
  ).toBe(409);
  expect(f.assigneeOf(b), 'batch is all or nothing').toBe('');
  expect(
    await status([
      [a, manager.id, null],
      [a, manager.id, null],
    ]),
    'duplicates',
  ).toBe(400);
  const ok = { applicationId: a, assigneeId: manager.id, previousAssigneeId: null };
  const bodies: unknown[] = [
    {},
    { assignments: [] },
    { assignments: Array.from({ length: 51 }, (_, i) => ({ ...ok, applicationId: `x${i}` })) },
    { assignments: [null] },
    { assignments: ['x'] },
    { assignments: [[]] },
    { assignments: [[ok]] },
    { assignments: ok },
    { assignments: [{ ...ok, previousAssigneeId: undefined }] },
    { assignments: [{ ...ok, assigneeId: null }] },
    { assignments: [{ ...ok, extra: 1 }] },
  ];
  const codes: string[] = [];
  for (const data of bodies) {
    const res = await request.post(f.assignments, { ...f.bearer(manager), data: data as object });
    if (res.status() !== 400) codes.push(`${JSON.stringify(data).slice(0, 80)} -> ${res.status()}`);
  }
  expect.soft(codes, 'malformed bodies are 400').toEqual([]);
  await request.post(app(a, '/reject'), { ...f.bearer(sa), data: { reason: 'Made up' } });
  expect(await status([[a, manager.id, null]]), 'closed').toBe(409);
});

test('concurrent assignment and deactivation lose nothing', async ({ request }) => {
  test.setTimeout(150_000);
  const sa = await f.seed(request);
  const one = await f.staff(request, 'MODERATOR');
  const two = await f.staff(request, 'ADMIN');
  const three = await f.staff(request, 'MODERATOR');
  const { list } = await f.applications(request, 4);
  const ids = list.map((x) => x.id);
  let previous: string | null = null;
  for (let i = 0; i < 8; i += 1) {
    // two different new holders; giving it to the current holder would be a no-op
    const [x, y] = [one.id, two.id, three.id].filter((id) => id !== previous) as [string, string];
    const done = await Promise.all([
      f.assign(request, sa, [[ids[0]!, x, previous]]),
      f.assign(request, sa, [[ids[0]!, y, previous]]),
    ]);
    expect(done.map((r) => r.status()).sort(), `round ${i}`).toEqual([200, 409]);
    previous = done[0]!.status() === 200 ? x : y;
    expect(f.assigneeOf(ids[0]!), 'the winner is stored').toBe(previous);
  }
  // reversed batches must not deadlock
  const batches = await Promise.all([
    f.assign(request, sa, [
      [ids[1]!, one.id, null],
      [ids[2]!, one.id, null],
    ]),
    f.assign(request, sa, [
      [ids[2]!, two.id, null],
      [ids[1]!, two.id, null],
    ]),
  ]);
  expect(batches.map((r) => r.status()).sort()).toEqual([200, 409]);
  expect(f.assigneeOf(ids[1]!)).toBe(f.assigneeOf(ids[2]!));
  for (let i = 0; i < 8; i += 1) {
    await request.post(`${f.users}/${one.id}/reactivate`, f.bearer(sa));
    const before = f.assigneeOf(ids[3]!) || null;
    const [assigned, off] = await Promise.all([
      f.assign(request, sa, [[ids[3]!, one.id, before]]),
      request.post(`${f.users}/${one.id}/deactivate`, f.bearer(sa)),
    ]);
    expect([200, 400, 409]).toContain(assigned.status());
    expect(off.status()).toBe(200);
    expect(f.assigneeOf(ids[3]!), `nothing left on a deactivated account ${i}`).not.toBe(one.id);
  }
});
