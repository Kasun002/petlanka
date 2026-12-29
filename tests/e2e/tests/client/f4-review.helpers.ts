import { expect, type APIRequestContext } from '@playwright/test';
import { adminLogin, bearer, root, sql, type Tokens } from './f2-pets.helpers';
import * as h from './f3-apply.helpers';

export const out = `${root}/qa-artifacts/f4-review`;
export const api = h.api;
export const admin = (id = '', rest = '') => `${api}/admin/applications${id && `/${id}`}${rest}`;
export const mine = (id: string, rest = '') => `${api}/client/applications/${id}${rest}`;

export const officer = (request: APIRequestContext) => adminLogin(request);

/** A new application of a made-up client, optionally with overridden form fields. */
export const apply = async (
  request: APIRequestContext,
  tokens: Tokens,
  over: Record<string, string> = {},
) => {
  const res = await h.submit(request, tokens, {
    ...h.fields(over),
    vaccination: h.vaccination(),
  });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as { id: string; number: string; pet: { id: string } };
};

export const act = (
  request: APIRequestContext,
  t: Tokens,
  id: string,
  action: 'approve' | 'reject' | 'request-info',
  data?: object,
) =>
  request.post(admin(id, `/${action}`), {
    ...bearer(t),
    ...(action === 'reject'
      ? { data: data ?? { reason: 'Made-up reason' } }
      : action === 'request-info'
        ? { data: data ?? INFO }
        : {}),
  });

export const INFO = {
  documents: ['STERILISATION_PROOF'],
  questions: ['Imported or local?'],
  message: 'Please send these made-up items',
  deadlineDays: 7,
};

export const read = async (request: APIRequestContext, t: Tokens, id: string) => {
  const res = await request.get(admin(id), bearer(t));
  expect(res.status()).toBe(200);
  return await res.json();
};

export const respond = (
  request: APIRequestContext,
  t: Tokens,
  id: string,
  requestId: string,
  extra: Record<string, ReturnType<typeof h.part> | string> = {
    STERILISATION_PROOF: h.part('proof.pdf', 'application/pdf', h.pdf()),
    answers: 'Born here',
  },
) => request.post(mine(id, '/response'), { ...bearer(t), multipart: { requestId, ...extra } });

/** Ask for information and return the request id. */
export const ask = async (
  request: APIRequestContext,
  t: Tokens,
  id: string,
  body: object = INFO,
) => {
  const res = await act(request, t, id, 'request-info', body);
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).infoRequests[0].id as string;
};

/** Moves the deadline of one of this run's own applications into the past. */
export const expire = (id: string) => {
  if (!/^[a-z0-9]+$/i.test(id)) throw new Error(`unexpected id ${id}`);
  sql(`update "Application" set "respondBy" = (now() at time zone 'utc') - interval '1 minute'
       where id = '${id}' and status = 'INFO_REQUIRED';
       update "InfoRequest" set "respondBy" = (now() at time zone 'utc') - interval '1 minute'
       where "applicationId" = '${id}' and "respondedAt" is null;`);
};
