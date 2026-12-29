import { BadRequestException } from '@nestjs/common';

export type OtpIdentifier = { phone?: string; email?: string };

/**
 * The only way to build a user filter from a login identifier. Prisma drops `undefined`
 * filters, so a missing identifier would match any user.
 */
export function identifierWhere({ phone, email }: OtpIdentifier): { phone: string } | { email: string } {
  if (phone && !email) return { phone };
  if (email && !phone) return { email };
  throw new BadRequestException('Send exactly one of phone or email');
}
