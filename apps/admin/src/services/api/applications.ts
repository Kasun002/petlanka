import type {
  AdminApplication,
  AdminApplicationList,
  AdminApplicationQuery,
  RejectApplicationBody,
  RequestInfoBody,
  ReviewNotesBody,
} from '@petlanka/types';
import api from './client';
import { nullIfNotFound } from './errors';

const BASE = '/v1/admin/applications';
const path = (id: string, rest = '') => `${BASE}/${encodeURIComponent(id)}${rest}`;

export const getApplications = (params: AdminApplicationQuery) =>
  api.get<AdminApplicationList>(BASE, { params }).then((r) => r.data);

export const getApplication = (id: string) =>
  api.get<AdminApplication>(path(id)).then((r) => r.data, nullIfNotFound);

export const approveApplication = (id: string) =>
  api.post<AdminApplication>(path(id, '/approve')).then((r) => r.data);

export const rejectApplication = (id: string, body: RejectApplicationBody) =>
  api.post<AdminApplication>(path(id, '/reject'), body).then((r) => r.data);

export const requestInfo = (id: string, body: RequestInfoBody) =>
  api.post<AdminApplication>(path(id, '/request-info'), body).then((r) => r.data);

export const saveReviewNotes = (id: string, body: ReviewNotesBody) =>
  api.put<AdminApplication>(path(id, '/notes'), body).then((r) => r.data);

export const getDocument = (id: string, documentId: string) =>
  api
    .get<Blob>(path(id, `/documents/${encodeURIComponent(documentId)}`), {
      responseType: 'blob',
      // a 4MB file on a slow link takes longer than the default 10s
      timeout: 120_000,
    })
    .then((r) => r.data);
