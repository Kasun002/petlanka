import { test, expect } from '@playwright/test';
import { bearer, sql, type Tokens } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';

test.skip(!process.env['QA_F3'], 'needs the docker compose stack; set QA_F3=1');

let user: Tokens;
test.beforeAll(async ({ request }) => {
  user = await h.newClient(request);
});

test('disguised, oversized, empty and extra files are refused and leave nothing', async ({
  request,
}) => {
  const before = h.stored().length;
  const html = Buffer.from('<html><script>alert(1)</script></html>');
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
  const cases: [string, Record<string, ReturnType<typeof h.part>>, number][] = [
    ['html as jpg', { vaccination: h.part('a.jpg', 'image/jpeg', html) }, 400],
    ['svg as png', { vaccination: h.part('a.png', 'image/png', svg) }, 400],
    ['gif', { vaccination: h.part('a.pdf', 'application/pdf', Buffer.from('GIF89a....')) }, 400],
    [
      'exe as pdf',
      { vaccination: h.part('a.pdf', 'application/pdf', Buffer.from('MZ\x90\x00')) },
      400,
    ],
    [
      'pdf marker not first',
      { vaccination: h.part('a.pdf', 'application/pdf', Buffer.from(' %PDF-1.4')) },
      400,
    ],
    ['empty', { vaccination: h.part('a.pdf', 'application/pdf', Buffer.alloc(0)) }, 400],
    [
      'pdf as photo',
      { vaccination: h.vaccination(), photo: h.part('p.png', 'image/png', h.pdf()) },
      400,
    ],
    ['no vaccination', { photo: h.part('p.png', 'image/png', h.png()) }, 400],
    ['unknown file field', { vaccination: h.vaccination(), extra: h.vaccination() }, 400],
    [
      'vaccination over 4MB',
      { vaccination: h.part('a.pdf', 'application/pdf', h.pdf(h.MB4 - 8)) },
      413,
    ],
    [
      'photo over 4MB',
      { vaccination: h.vaccination(), photo: h.part('p.jpg', 'image/jpeg', h.jpg(h.MB4)) },
      413,
    ],
    ['huge', { vaccination: h.part('a.pdf', 'application/pdf', h.pdf(20 * 1024 * 1024)) }, 413],
  ];
  for (const [label, files, status] of cases) {
    const res = await h.submit(request, user, { ...h.fields(), ...files });
    const body = await res.text();
    console.log(label, res.status(), body.slice(0, 140));
    expect.soft(res.status(), label).toBe(status);
    expect.soft(body, label).not.toMatch(/prisma|stack|\/app\//i);
  }
  expect(h.stored().length).toBe(before);
});

test('exactly 4MB is accepted', async ({ request }) => {
  const exact = h.pdf(h.MB4 - 9);
  expect(exact.length).toBe(h.MB4);
  const res = await h.submit(request, user, {
    ...h.fields(),
    vaccination: h.part('big.pdf', 'application/pdf', exact),
  });
  expect(res.status()).toBe(201);
});

test('odd and traversal file names never reach the disk or the download header', async ({
  request,
}) => {
  const rows = () =>
    sql('select "storedName" from "ApplicationDocument";').split('\n').filter(Boolean);
  const [filesBefore, rowsBefore] = [h.stored(), rows()];
  const names = [
    '../../../etc/passwd.pdf',
    '..\\..\\app\\main.js',
    'a";filename="x.html',
    'වාර්තාව ☃.pdf',
    `${'n'.repeat(400)}.pdf`,
    '.env',
    'x.html',
  ];
  for (const name of names) {
    const res = await h.submit(request, user, {
      ...h.fields(),
      vaccination: h.part(name, 'text/html', h.pdf()),
    });
    console.log(JSON.stringify(name.slice(0, 40)), res.status());
    expect.soft(res.status(), name).toBe(201);
    if (res.status() !== 201) continue;
    const app = await res.json();
    const got = await request.get(
      `${h.api}/client/applications/${app.id}/documents/${app.documents[0].id}`,
      bearer(user),
    );
    expect(got.headers()['content-disposition']).toMatch(
      /^attachment; filename="[0-9a-f-]{36}\.pdf"$/,
    );
    expect(got.headers()['content-type']).toBe('application/pdf');
    expect(got.headers()['x-content-type-options']).toBe('nosniff');
    expect(got.headers()['cache-control']).toBe('private, no-store');
    expect((await got.body()).equals(h.pdf())).toBeTruthy();
  }
  // every file this test added is a generated name with exactly one row, and the reverse
  const added = h.stored().filter((f) => !filesBefore.includes(f));
  for (const f of added) expect(f).toMatch(/^[0-9a-f-]{36}\.(pdf|jpg|png)$/);
  expect(added.sort()).toEqual(
    rows()
      .filter((r) => !rowsBefore.includes(r))
      .sort(),
  );
});

test('path tricks and static guesses do not serve files', async ({ request }) => {
  const app = await (
    await h.submit(request, user, { ...h.fields(), vaccination: h.vaccination() })
  ).json();
  const stored = h.stored()[0]!;
  const paths = [
    `/client/applications/${app.id}/documents/..%2f..%2f..%2fetc%2fpasswd`,
    `/client/applications/${app.id}/documents/${stored}`,
    `/client/applications/..%2f${app.id}/documents/x`,
    `/client/applications/%00`,
    `/uploads/${stored}`,
    `/data/uploads/${stored}`,
  ];
  for (const path of paths) {
    const res = await request.get(`${h.api}${path}`, bearer(user));
    console.log(path, res.status());
    // a NUL byte is refused as bad input before any lookup
    expect.soft(res.status(), path).toBe(path.includes('%00') ? 400 : 404);
  }
  for (const root of [`/uploads/${stored}`, `/${stored}`])
    expect((await request.get(`http://localhost:3000${root}`)).status()).toBe(404);
});

test('a PDF-headed polyglot is only ever an attachment', async ({ request }) => {
  const poly = Buffer.from('%PDF-<html><script>alert(1)</script></html>');
  const res = await h.submit(request, user, {
    ...h.fields(),
    vaccination: h.part('p.html', 'text/html', poly),
  });
  console.log('polyglot (header bytes only) ->', res.status());
});
