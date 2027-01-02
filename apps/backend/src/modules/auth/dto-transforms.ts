import { TransformFnParams } from 'class-transformer';

export const lowerCaseEmail = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Sri Lankan numbers are stored as +94XXXXXXXXX; other values are left for the validator. */
export const canonicalPhone = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.replace(/^(?:0|94)(?=\d{9}$)/, '+94') : value;
