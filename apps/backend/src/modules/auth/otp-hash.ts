import { createHmac, timingSafeEqual } from 'crypto';

// A code lives 5 minutes and allows 5 guesses; the server-side key protects a leaked table.
export function hashOtp(code: string): string {
  const key = process.env['OTP_PEPPER'] || process.env['JWT_SECRET'] || '';
  return createHmac('sha256', key).update(code).digest('hex');
}

export function otpMatches(code: string, stored: string): boolean {
  const hash = Buffer.from(hashOtp(code));
  const other = Buffer.from(stored);
  return hash.length === other.length && timingSafeEqual(hash, other);
}
