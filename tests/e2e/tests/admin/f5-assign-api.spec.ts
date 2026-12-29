import { test, expect, type APIRequestContext } from '@playwright/test';
import * as f from './f5-assign.helpers';

test.skip(!process.env['QA_F5'], 'needs the docker compose stack; set QA_F5=1');
test.describe.configure({ mode: 'serial' });
test.afterAll(async ({ request }) => f.cleanUp(request));

const A = `${f.api}/admin`;
type Method = 'get' | 'post' | 'patch' | 'put';
// [method, path, allowed roles, status an allowed role gets for this harmless input]
const ALL = 'SAM';
const ROUTES: [Method, string, string, number][] = [
  ['get', '/users', 'S', 200],
  ['post', '/users', 'S', 400],
  ['patch', '/users/nope', 'S', 404],
  ['post', '/users/nope/deactivate', 'S', 404],
  ['post', '/users/nope/reactivate', 'S', 404],
  ['get', '/assignments/reviewers', 'SA', 200],
  ['post', '/assignments', 'SA', 400],
  ['get', '/applications', ALL, 200],
  ['get', '/applications/nope', ALL, 404],
  ['get', '/applications/nope/documents/nope', ALL, 404],
  ['post', '/applications/nope/approve', ALL, 404],
  ['post', '/applications/nope/reject', ALL, 400],
  ['post', '/applications/nope/request-info', ALL, 400],
  ['put', '/applications/nope/notes', ALL, 400],
  ['get', '/pets', ALL, 200],
  ['get', '/pets/nope', ALL, 404],
];

const call = (request: APIRequestContext, method: Method, path: string, token?: string) =>
  request[method](`${A}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    ...(method === 'get' ? {} : { data: {} }),
  });

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

test('permission table on every admin route', async ({ request }) => {
  const sa = await f.staff(request, 'SUPER_ADMIN');
  const manager = await f.staff(request, 'ADMIN');
  const reviewer = await f.staff(request, 'MODERATOR');
  const client = await f.h.newClient(request);
  const [head, body, sig] = reviewer.accessToken.split('.') as [string, string, string];
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
  const forged = { ...claims, role: 'SUPER_ADMIN' };
  const bad: [string, string | undefined, number][] = [
    ['no token', undefined, 401],
    ['garbage', 'abc.def.ghi', 401],
    ['refresh token', sa.refreshToken, 401],
    ['tampered role', `${head}.${b64(forged)}.${sig}`, 401],
    ['alg none', `${b64({ alg: 'none', typ: 'JWT' })}.${b64(forged)}.`, 401],
    ['client token', client.accessToken, 403],
  ];
  const wrong: string[] = [];
  let checks = 0;
  for (const [method, path, roles, ok] of ROUTES) {
    const actors: [string, string | undefined, number][] = [
      ...bad,
      ['SUPER_ADMIN', sa.accessToken, ok],
      ['ADMIN', manager.accessToken, roles.includes('A') ? ok : 403],
      ['MODERATOR', reviewer.accessToken, roles.includes('M') ? ok : 403],
    ];
    for (const [who, token, expected] of actors) {
      const res = await call(request, method, path, token);
      checks += 1;
      if (res.status() !== expected) {
        wrong.push(`${method} ${path} as ${who}: ${res.status()} expected ${expected}`);
      }
    }
  }
  console.log(`permission checks: ${checks}`);
  expect(wrong).toEqual([]);
  // case variants must not slip past the guard; version-less paths do not exist
  expect((await call(request, 'get', '/USERS', reviewer.accessToken)).status()).toBe(403);
  expect((await request.get(`${f.api.replace('/v1', '')}/admin/users`)).status()).toBe(404);
  // admin tokens on the client side
  for (const path of ['/client/me', '/client/pets', '/client/applications']) {
    const res = await request.get(`${f.api}${path}`, f.bearer(sa));
    expect([403, 404], path).toContain(res.status());
  }
  for (const [side, token] of [
    ['client', sa.refreshToken],
    ['admin', client.refreshToken],
  ]) {
    const res = await request.post(`${f.api}/${side}/auth/refresh`, {
      data: { refreshToken: token },
    });
    expect(res.status(), `${side} refresh with the other side's token`).toBe(401);
  }
});

test('no escalation, no self change, strict input', async ({ request }) => {
  const sa = await f.staff(request, 'SUPER_ADMIN');
  const manager = await f.staff(request, 'ADMIN');
  const patch = (t: f.Tokens, id: string, data: object) =>
    request.patch(`${f.users}/${id}`, { ...f.bearer(t), data });
  expect((await patch(manager, manager.id, { role: 'SUPER_ADMIN' })).status()).toBe(403);
  for (const role of ['ADMIN', 'MODERATOR']) {
    expect((await patch(sa, sa.id, { role })).status(), 'own role').toBe(403);
  }
  const self = await request.post(`${f.users}/${sa.id}/deactivate`, f.bearer(sa));
  expect(self.status(), 'self deactivate').toBe(403);
  expect((await patch(sa, sa.id, { role: 'SUPER_ADMIN', district: 'Kandy' })).status()).toBe(200);
  for (const data of [
    { isActive: false },
    { tokenVersion: 0 },
    { passwordHash: 'x' },
    { email: 'f5qa.other@test.lk' },
    { id: 'x' },
    { role: null },
    { role: 'OWNER' },
    { firstName: null },
    { firstName: '   ' },
    { firstName: 'x'.repeat(61) },
    { firstName: 'a\u0000b' },
    { district: 'Atlantis' },
    { district: '' },
  ]) {
    const res = await patch(sa, manager.id, data);
    expect(res.status(), JSON.stringify(data)).toBe(400);
  }
  const good = { email: `f5qa.${f.run}.x@test.lk`, firstName: 'Q', lastName: 'A', role: 'ADMIN' };
  for (const extra of [
    { passwordHash: 'x' },
    { isActive: false },
    { tokenVersion: 9 },
    { id: 'chosen' },
    { email: 'nope' },
    { role: undefined },
    { firstName: ['a'] },
  ]) {
    const res = await request.post(f.users, { ...f.bearer(sa), data: { ...good, ...extra } });
    expect(res.status(), JSON.stringify(extra)).toBe(400);
  }
  const dup = await request.post(f.users, {
    ...f.bearer(sa),
    data: { ...good, email: `  ${manager.email.toUpperCase()} ` },
  });
  expect(dup.status(), await dup.text()).toBe(409);
  for (const q of ['limit=51', 'page=0', 'role=X', 'status=X', 'district=X', 'foo=1', 'role=']) {
    expect((await request.get(`${f.users}?${q}`, f.bearer(sa))).status(), q).toBe(400);
  }
  const wild = await request.get(`${f.users}?search=%25`, f.bearer(sa));
  expect((await wild.json()).total, '% is literal').toBe(0);
});

test('two Super Admins cannot remove each other', async ({ request }) => {
  for (const how of ['deactivate', 'demote', 'deactivate', 'demote']) {
    const one = await f.staff(request, 'SUPER_ADMIN');
    const two = await f.staff(request, 'SUPER_ADMIN');
    const hit = (actor: f.Staff, target: f.Staff) =>
      how === 'deactivate'
        ? request.post(`${f.users}/${target.id}/deactivate`, f.bearer(actor))
        : request.patch(`${f.users}/${target.id}`, {
            ...f.bearer(actor),
            data: { role: 'MODERATOR' },
          });
    const done = await Promise.all([hit(one, two), hit(two, one)]);
    const codes = done.map((res) => res.status());
    expect(codes.filter((c) => c === 200).length, `${how}: ${codes}`).toBe(1);
    for (const c of codes) expect([200, 401, 403]).toContain(c);
  }
});

test('issued tokens end at once', async ({ request }) => {
  const sa = await f.seed(request);
  const me = (t: f.Tokens) => request.get(`${A}/applications`, f.bearer(t));
  const renew = (t: f.Tokens) =>
    request.post(`${A}/auth/refresh`, { data: { refreshToken: t.refreshToken } });
  const patch = (id: string, data: object) =>
    request.patch(`${f.users}/${id}`, { ...f.bearer(sa), data });
  const user = await f.staff(request, 'ADMIN');
  await patch(user.id, { firstName: 'Renamed', district: 'Galle' });
  expect((await me(user)).status(), 'name change keeps the session').toBe(200);
  await patch(user.id, { role: 'MODERATOR' });
  expect((await me(user)).status()).toBe(401);
  expect((await renew(user)).status()).toBe(401);
  await patch(user.id, { role: 'ADMIN' });
  expect((await me(user)).status(), 'role back does not revive').toBe(401);
  const again = await (await f.login(request, user.email.toUpperCase(), user.password)).json();
  expect((await me(again)).status()).toBe(200);
  await request.post(`${f.users}/${user.id}/deactivate`, f.bearer(sa));
  expect((await me(again)).status()).toBe(401);
  expect((await renew(again)).status()).toBe(401);
  expect((await f.login(request, user.email, user.password)).status()).toBe(401);
  await request.post(`${f.users}/${user.id}/reactivate`, f.bearer(sa));
  expect((await me(again)).status(), 'reactivation does not revive').toBe(401);
  expect((await renew(again)).status()).toBe(401);

  // refresh and sign-in racing a deactivation must not leave a working token
  for (let i = 0; i < 5; i += 1) {
    await request.post(`${f.users}/${user.id}/reactivate`, f.bearer(sa));
    const t = await (await f.login(request, user.email, user.password)).json();
    const [a, , b] = await Promise.all([
      renew(t),
      request.post(`${f.users}/${user.id}/deactivate`, f.bearer(sa)),
      f.login(request, user.email, user.password),
    ]);
    for (const res of [a, b]) {
      if (!res.ok()) continue;
      const got = await res.json();
      expect((await me(got)).status(), `raced token ${i}`).toBe(401);
      expect((await renew(got)).status(), `raced refresh ${i}`).toBe(401);
    }
  }
});
