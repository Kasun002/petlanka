import { isAxiosError } from 'axios';

/** 409 on register or PATCH /me: the NIC belongs to another account. */
export const isNicInUse = (error: unknown) => isAxiosError(error) && error.response?.status === 409;

/** 429 on OTP request or verify: an attempt or rate limit was hit. */
export const isTooManyRequests = (error: unknown) => isAxiosError(error) && error.response?.status === 429;

export const nullIfNotFound = (error: unknown): null => {
  if (isAxiosError(error) && error.response?.status === 404) return null;
  throw error;
};
