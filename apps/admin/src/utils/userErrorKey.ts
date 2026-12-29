import { isAxiosError } from 'axios';

/** Why an account change failed, as a `users` `errors.*` key. */
export const userErrorKey = (error: unknown): 'forbidden' | 'gone' | 'invalid' | 'generic' => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 403) return 'forbidden';
  if (status === 404) return 'gone';
  if (status === 400) return 'invalid';
  return 'generic';
};
