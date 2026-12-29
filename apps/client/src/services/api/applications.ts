import type {
  LicenceApplication,
  PaginatedResponse,
  RequestDocumentCode,
  RespondFields,
  SubmitApplicationFields,
} from '@petlanka/types';
import api from './client';
import { nullIfNotFound } from './errors';

export type RequestFiles = Partial<Record<RequestDocumentCode, File>>;

export interface ApplicationFiles {
  vaccination: File;
  photo: File | null;
}

// Two 4MB files on a slow mobile link take far longer than the client's 10s default.
const UPLOAD_TIMEOUT_MS = 120_000;

export const submitApplication = async (
  fields: SubmitApplicationFields,
  files: ApplicationFiles,
  onProgress?: (percent: number) => void,
): Promise<LicenceApplication> => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined) body.append(name, String(value));
  }
  body.append('vaccination', files.vaccination);
  if (files.photo) body.append('photo', files.photo);

  const response = await api.post<LicenceApplication>('/v1/client/applications', body, {
    // Without this the client's JSON default turns the FormData into JSON; the browser adds the boundary.
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: UPLOAD_TIMEOUT_MS,
    onUploadProgress: ({ loaded, total }) => {
      if (total) onProgress?.(Math.round((loaded / total) * 100));
    },
  });
  return response.data;
};

// ponytail: one page of 50; a pet has a handful of applications.
export const getPetApplications = (petId: string) =>
  api
    .get<PaginatedResponse<LicenceApplication>>('/v1/client/applications', { params: { petId, limit: 50 } })
    .then((r) => r.data.data);

export const getApplication = (id: string) =>
  api
    .get<LicenceApplication>(`/v1/client/applications/${encodeURIComponent(id)}`)
    .then((r) => r.data, nullIfNotFound);

export const respondToRequest = async (
  id: string,
  { requestId, answers = [] }: RespondFields,
  files: RequestFiles,
): Promise<LicenceApplication> => {
  const body = new FormData();
  body.append('requestId', requestId);
  for (const answer of answers) body.append('answers', answer);
  for (const [code, file] of Object.entries(files)) body.append(code, file);

  const response = await api.post<LicenceApplication>(
    `/v1/client/applications/${encodeURIComponent(id)}/response`,
    body,
    { headers: { 'Content-Type': 'multipart/form-data' }, timeout: UPLOAD_TIMEOUT_MS },
  );
  return response.data;
};
