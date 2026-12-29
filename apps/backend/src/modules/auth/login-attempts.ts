import { HttpException, HttpStatus } from '@nestjs/common';

const MAX_FAILURES = 5;
const WINDOW_MS = 5 * 60 * 1000;
const SWEEP_AT = 1000;

/**
 * Admin sign-in failures per email, whether or not the account exists. An attempt is counted before
 * the password is checked and cleared on success, so parallel guesses cannot exceed the cap. The
 * window runs from the first failure and is never extended, so a lock ends by itself.
 */
// ponytail: in memory like the per-IP throttle; needs shared storage for several instances
export class LoginAttempts {
  private readonly byEmail = new Map<string, { count: number; until: number }>();

  claim(email: string): void {
    const now = Date.now();
    if (this.byEmail.size >= SWEEP_AT) this.sweep(now);
    const key = email.toLowerCase();
    const entry = this.byEmail.get(key);
    if (!entry || entry.until <= now) {
      this.byEmail.set(key, { count: 1, until: now + WINDOW_MS });
    } else if (entry.count < MAX_FAILURES) {
      entry.count += 1;
    } else {
      throw new HttpException('Too many attempts, try again later', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  clear(email: string): void {
    this.byEmail.delete(email.toLowerCase());
  }

  private sweep(now: number): void {
    for (const [key, { until }] of this.byEmail) if (until <= now) this.byEmail.delete(key);
  }
}
