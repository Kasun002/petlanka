import { TransformFnParams } from 'class-transformer';

/** Stores one spelling of an old-format NIC so the unique index catches duplicates. */
export const upperCaseNic = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.toUpperCase() : value;

/** Runs before validation, so blank strings fail the length rules. */
export const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;
