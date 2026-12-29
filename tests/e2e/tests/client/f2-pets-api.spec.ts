import { test, expect, type APIRequestContext } from '@playwright/test';
import type { AdminPet, Pet } from '../../../../packages/types/src/pet';
import {
  api,
  ADMIN,
  OWNERS,
  adminLogin,
  bearer,
  clientLogin,
  sql,
  type Tokens,
} from './f2-pets.helpers';

test.skip(!process.env['QA_F2'], 'needs the docker compose stack; set QA_F2=1');
test.describe.configure({ mode: 'serial' });

const clients: Record<string, Tokens> = {};
let admin: Tokens;
let all: AdminPet[];

const get = (request: APIRequestContext, path: string, t?: Tokens) =>
  request.get(`${api}${path}`, t ? bearer(t) : {});
const list = async (request: APIRequestContext, query: string) => {
  const res = await get(request, `/admin/pets${query}`, admin);
  expect(res.status(), query).toBe(200);
  return (await res.json()) as { data: AdminPet[]; total: number };
};

test.beforeAll(async ({ request }) => {
  for (const name of OWNERS) clients[name] = await clientLogin(request, name);
  admin = await adminLogin(request);
  all = (await list(request, '?limit=50')).data;
});

test('client isolation', async ({ request }) => {
  const mine: Record<string, string[]> = {};
  for (const name of OWNERS) {
    const body = await (await get(request, '/client/pets?limit=50', clients[name])).json();
    mine[name] = (body.data as Pet[]).map((p) => p.id);
    expect(body.total).toBe(name === 'nimal' ? 0 : 4);
    expect(JSON.stringify(body)).not.toContain('owner');
  }
  for (const name of OWNERS)
    for (const pet of all) {
      const res = await get(request, `/client/pets/${pet.id}`, clients[name]);
      expect(res.status(), `${name} ${pet.id}`).toBe(mine[name]!.includes(pet.id) ? 200 : 404);
    }
  expect((await get(request, '/client/pets/nope', clients['kasun'])).status()).toBe(404);
  expect((await get(request, `/client/pets?ownerId=x`, clients['kasun'])).status()).toBe(400);
});

test('auth and roles', async ({ request }) => {
  const id = all[0]!.id;
  for (const path of ['/client/pets', `/client/pets/${id}`, '/admin/pets', `/admin/pets/${id}`]) {
    const other = path.startsWith('/client') ? admin : clients['kasun'];
    expect((await get(request, path)).status(), path).toBe(401);
    expect((await get(request, path, { accessToken: 'junk', refreshToken: '' })).status()).toBe(
      401,
    );
    expect((await get(request, path, other)).status(), path).toBe(403);
    // a refresh token must not work as an access token
    const own = path.startsWith('/client') ? clients['kasun']! : admin;
    const asAccess = { accessToken: own.refreshToken, refreshToken: '' };
    expect((await get(request, path, asAccess)).status(), `refresh as access ${path}`).toBe(401);
  }
  const cross = await request.post(`${api}/admin/auth/refresh`, {
    data: { refreshToken: clients['kasun']!.refreshToken },
  });
  expect(cross.status()).toBe(401);
});

test('admin search, filters, pagination, validation', async ({ request }) => {
  expect(all.length).toBe(12);
  expect(all[0]!.owner.fullName).toBeTruthy();
  const match = (f: (p: AdminPet) => boolean) =>
    all
      .filter(f)
      .map((p) => p.id)
      .sort();
  const ids = async (q: string) => (await list(request, q)).data.map((p) => p.id).sort();
  const has = (p: AdminPet, term: string) =>
    [p.name, p.microchip, p.licenceNumber, p.owner.fullName].some((v) =>
      v?.toLowerCase().includes(term.toLowerCase()),
    );
  for (const term of ['sim', 'SILVA', 'LK900000000000', 'PL-TEST-0000', 'zzz', '  rocky  '])
    expect(await ids(`?limit=50&search=${encodeURIComponent(term)}`), term).toEqual(
      match((p) => has(p, term.trim())),
    );
  for (const species of ['Dog', 'Cat', 'Bird'])
    expect(await ids(`?species=${species}&limit=50`)).toEqual(match((p) => p.species === species));
  for (const status of ['ACTIVE', 'EXPIRES', 'EXPIRED', 'PENDING'])
    expect(await ids(`?status=${status}&limit=50`), status).toEqual(
      match((p) => p.status === status),
    );
  expect(await ids('?district=Kandy&species=Dog&status=ACTIVE&search=silva')).toEqual(
    match((p) => p.district === 'Kandy' && p.species === 'Dog' && p.status === 'ACTIVE'),
  );
  const pages = [];
  for (const page of [1, 2, 3]) pages.push(await list(request, `?limit=5&page=${page}`));
  expect(pages.map((p) => [p.data.length, p.total])).toEqual([
    [5, 12],
    [5, 12],
    [2, 12],
  ]);
  expect(pages.flatMap((p) => p.data.map((d) => d.id))).toEqual(all.map((p) => p.id));
  expect((await list(request, '?page=99')).data).toEqual([]);
  for (const q of [
    'species=',
    'status=',
    'district=',
    'status=INACTIVE',
    'district=Negombo',
    'limit=51',
    'page=0',
    'x=1',
  ])
    expect((await get(request, `/admin/pets?${q}`, admin)).status(), q).toBe(400);
  expect((await get(request, '/admin/pets/nope', admin)).status()).toBe(404);
  // LIKE wildcards are literal text
  for (const term of ['%', '_', '\\', 'S_mba', 'S%a'])
    expect((await list(request, `?search=${encodeURIComponent(term)}`)).total, term).toBe(0);
  expect((await get(request, `/admin/pets?search=${'a'.repeat(101)}`, admin)).status()).toBe(400);
});

test('admin search finds a name that really contains % _ and \\', async ({ request }) => {
  const remove = () => sql(`delete from "Pet" where id='qa-wildcard';`);
  remove();
  sql(`insert into "Pet"(id,"ownerId",name,species,breed,sex,sterilised,dob,district,city,"updatedAt")
    select 'qa-wildcard',"ownerId",'Qa_1%\\x',species,breed,sex,sterilised,dob,district,city,now()
    from "Pet" where id='seed-pet-00001';`);
  try {
    for (const term of ['%', '_', '\\', 'a_1%\\x']) {
      const found = await list(request, `?search=${encodeURIComponent(term)}`);
      expect(
        found.data.map((p) => p.id),
        term,
      ).toEqual(['qa-wildcard']);
    }
  } finally {
    remove();
  }
});

test('admin refresh keeps the role, refuses deactivated admins', async ({ request }) => {
  const email = 'qa.moderator@example.com';
  const remove = () => sql(`delete from "Admin" where email='${email}';`);
  remove();
  // made-up MODERATOR sharing the seeded admin's password hash, removed afterwards
  sql(`insert into "Admin"(id,email,"passwordHash","firstName","lastName",role,"updatedAt")
    select 'qa-moderator','${email}',"passwordHash",'Qa','Moderator','MODERATOR',now()
    from "Admin" where email='${ADMIN.email}';`);
  try {
    const first = await adminLogin(request, { email, password: ADMIN.password });
    const refresh = (t: Tokens) =>
      request.post(`${api}/admin/auth/refresh`, { data: { refreshToken: t.refreshToken } });
    const res = await refresh(first);
    expect(res.status()).toBe(201);
    const second = (await res.json()) as Tokens;
    const claims = JSON.parse(
      Buffer.from(second.accessToken.split('.')[1]!, 'base64url').toString(),
    );
    expect(claims.role).toBe('MODERATOR');
    expect((await get(request, '/admin/pets', second)).status()).toBe(200);
    expect((await get(request, `/admin/pets/${all[0]!.id}`, second)).status()).toBe(200);
    expect((await refresh(first)).status(), 'rotated token reuse').toBe(401);
    sql(`update "Admin" set "isActive"=false where email='${email}';`);
    expect((await refresh(second)).status(), 'deactivated').toBe(401);
  } finally {
    remove();
  }
});
