import { expect, test } from '@playwright/test';
import { adminLogin, api, bearer, sql } from '../client/f2-pets.helpers';

test.skip(!process.env['QA_F6'], 'needs the docker compose stack; set QA_F6=1');

// Read only: the dev database's figures against independent SQL, with Postgres doing the time zone.
const local = (column: string) => `((${column} at time zone 'UTC') at time zone 'Asia/Colombo')`;
const nowLocal = `(now() at time zone 'Asia/Colombo')`;
const json = (query: string) => JSON.parse(sql(query).trim());

test('dev data: dashboard, reports and owner totals equal SQL', async ({ request }) => {
  const boss = bearer(await adminLogin(request));
  const read = async (path: string) => (await request.get(`${api}/admin/${path}`, boss)).json();
  const revenue = (part: string) =>
    `(select json_build_object('amount', coalesce(sum("feeAmount"),0), 'testData', coalesce(bool_or("mockPayment"),false)) from "Application" where date_trunc('${part}', ${local('"paidAt"')}) = date_trunc('${part}', ${nowLocal}))`;
  const dash = await read('dashboard');
  const report = await read('reports');
  const expected = json(`select json_build_object(
    'registeredPets', (select count(*) from "Pet"),
    'activeLicences', (select count(*) from "Pet" where "licenceExpiresAt" >= ${nowLocal}::date),
    'pendingApplications', (select count(*) from "Application" where status = 'PENDING'),
    'revenueThisMonth', ${revenue('month')})`);
  expect(dash).toMatchObject(expected);
  expect(dash.recentApplications.map((a: { id: string }) => a.id)).toEqual(
    json(
      `select json_agg(id) from (select id from "Application" order by "createdAt" desc limit 5) x`,
    ),
  );
  expect(report.summary).toEqual(
    json(`select json_build_object('totalApplications', count(*),
      'approved', count(*) filter (where status='APPROVED'),
      'averageProcessingDays', round((avg(extract(epoch from "decidedAt" - "createdAt")) filter (where status in ('APPROVED','REJECTED')) / 86400)::numeric, 1),
      'revenueYearToDate', ${revenue('year')}) from "Application"`),
  );
  expect(report.monthly).toEqual(
    json(`select json_agg(json_build_object('month', to_char(m,'YYYY-MM'),
      'applications', (select count(*) from "Application" where date_trunc('month', ${local('"createdAt"')}) = m),
      'approved', (select count(*) from "Application" where status='APPROVED' and date_trunc('month', ${local('"createdAt"')}) = m)) order by m)
      from generate_series(date_trunc('month', ${nowLocal}) - interval '5 months', date_trunc('month', ${nowLocal}), interval '1 month') m`),
  );
  expect(report.byDistrict).toEqual(
    json(
      `select json_agg(x) from (select p.district, count(*) as count from "Application" a join "Pet" p on p.id=a."petId" group by p.district order by count desc, p.district) x`,
    ),
  );
  expect((await read('owners?limit=1')).total).toBe(
    json(`select count(*) from "User" where "isVerified"`),
  );
});
