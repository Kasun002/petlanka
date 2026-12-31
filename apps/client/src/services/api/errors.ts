import { isAxiosError } from 'axios';

/** 409 on register or PATCH /me: the NIC belongs to another account. */
export const isNicInUse = (error: unknown) => isAxiosError(error) && error.response?.status === 409;

/** 429 on OTP request or verify: an attempt or rate limit was hit. */
export const isTooManyRequests = (error: unknown) => isAxiosError(error) && error.response?.status === 429;

export const nullIfNotFound = (error: unknown): null => {
  if (isAxiosError(error) && error.response?.status === 404) return null;
  throw error;
};

export type SubmitErrorKey = 'microchip' | 'feeChanged' | 'closedDistrict' | 'tooLarge' | 'tooMany' | 'unavailable' | 'profile' | 'rejected' | 'fileContent' | 'network' | 'generic';

const SUBMIT_ERRORS: Partial<Record<number, SubmitErrorKey>> = {
  400: 'rejected', 409: 'microchip', 413: 'tooLarge', 429: 'tooMany', 503: 'unavailable',
};

/** Why POST /client/applications failed, as an `apply` `errors.*` key. */
export const submitErrorKey = (error: unknown): SubmitErrorKey => {
  if (!isAxiosError<{ message?: unknown }>(error)) return 'generic';
  if (!error.response) return 'network';
  const message = error.response.data?.message;
  if (typeof message === 'string' && message.startsWith('Complete your profile')) return 'profile';
  if (typeof message === 'string' && message.includes('must be a JPG')) return 'fileContent';
  if (typeof message === 'string' && message.startsWith('The licence fee has changed')) return 'feeChanged';
  if (typeof message === 'string' && message.includes('not open for this district')) return 'closedDistrict';
  return SUBMIT_ERRORS[error.response.status] ?? 'generic';
};

/** Why POST /client/applications/:id/response failed, as an `applications` `errors.*` key. */
export const respondErrorKey = (error: unknown) => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 404) return 'gone';
  if (status === 409) return 'conflict';
  if (status === 413) return 'tooLarge';
  if (status === 429) return 'tooMany';
  if (status === 400) return 'rejected';
  return 'generic';
};
