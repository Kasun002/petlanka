import { UPLOAD_MAX_BYTES } from '@petlanka/types';

export const PHOTO_TYPES = ['image/jpeg', 'image/png'];
export const DOCUMENT_TYPES = [...PHOTO_TYPES, 'application/pdf'];

/** A first check only: the server judges the real content. Returns a `files.*` i18n key. */
export const fileError = (file: File, types: string[]): 'type' | 'size' | 'empty' | null => {
  if (!types.includes(file.type)) return 'type';
  if (file.size === 0) return 'empty';
  return file.size > UPLOAD_MAX_BYTES ? 'size' : null;
};
