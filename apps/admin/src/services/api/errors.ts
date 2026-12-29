import { isAxiosError } from 'axios';

export const nullIfNotFound = (error: unknown): null => {
  if (isAxiosError(error) && error.response?.status === 404) return null;
  throw error;
};
