import type { AssignApplicationsBody, AssignApplicationsResponse, Reviewer } from '@petlanka/types';
import api from './client';

const BASE = '/v1/admin/assignments';

export const getReviewers = () => api.get<Reviewer[]>(`${BASE}/reviewers`).then((r) => r.data);

export const assignApplications = (body: AssignApplicationsBody) =>
  api.post<AssignApplicationsResponse>(BASE, body).then((r) => r.data);
