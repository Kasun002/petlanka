import type {
  ApplicationSummaryDto,
  ApplicationDetailDto,
  CreateApplicationResultDto,
} from '@petlanka/types';
import api from './client';

export interface CreateApplicationBody {
  petId?: string;
  petName?: string;
  species?: string;
  breed?: string;
  dob?: string;
  microchip?: string;
}

export const listApplications = () =>
  api.get<ApplicationSummaryDto[]>('/v1/client/applications').then((r) => r.data);

export const getApplication = (id: string) =>
  api.get<ApplicationDetailDto>(`/v1/client/applications/${id}`).then((r) => r.data);

export const createApplication = (body: CreateApplicationBody) =>
  api.post<CreateApplicationResultDto>('/v1/client/applications', body).then((r) => r.data);

export const respondToApplication = (id: string, text: string) =>
  api.post(`/v1/client/applications/${id}/respond`, { text }).then((r) => r.data);
