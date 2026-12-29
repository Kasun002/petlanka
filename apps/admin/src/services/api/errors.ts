import { isAxiosError } from 'axios';

export const nullIfNotFound = (error: unknown): null => {
  if (isAxiosError(error) && error.response?.status === 404) return null;
  throw error;
};

/** Why an admin action failed, as an `applications` `errors.*` key. */
export const actionErrorKey = (error: unknown): 'conflict' | 'gone' | 'invalid' | 'generic' => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 409) return 'conflict';
  if (status === 404) return 'gone';
  if (status === 400 || status === 413) return 'invalid';
  return 'generic';
};
