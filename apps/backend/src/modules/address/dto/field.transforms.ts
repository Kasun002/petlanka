import { TransformFnParams } from 'class-transformer';

/** Stores one spelling of an old-format NIC so the unique index catches duplicates. */
export const upperCaseNic = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.toUpperCase() : value;

const clean = (value: unknown): unknown =>
  typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : value;

/**
 * Runs before validation, so blank strings fail the length rules and a line break counts as one
 * character, as in the browser (multipart sends CRLF).
 */
export const trim = ({ value }: TransformFnParams): unknown => clean(value);

/** `trim` for a list of texts. A lone string becomes a list of one. */
export const trimEach = ({ value }: TransformFnParams): unknown => {
  const list: unknown = typeof value === 'string' ? [value] : value;
  return Array.isArray(list) ? list.map(clean) : list;
};
