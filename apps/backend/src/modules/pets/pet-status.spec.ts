import { petStatus, statusWhere, today } from './pet-status';

const day = (iso: string): Date => new Date(iso);
const now = day('2026-06-15');

describe('pet status', () => {
  it.each([
    [null, 'PENDING'],
    ['2026-06-14', 'EXPIRED'],
    ['2026-06-15', 'EXPIRES'],
    ['2026-07-15', 'EXPIRES'],
    ['2026-07-16', 'ACTIVE'],
  ])('expiry %s is %s', (expiry, status) => {
    expect(petStatus(expiry ? day(expiry) : null, now)).toBe(status);
  });

  it('filters with the same boundaries', () => {
    expect(statusWhere('PENDING', now)).toEqual({ licenceExpiresAt: null });
    expect(statusWhere('EXPIRED', now)).toEqual({ licenceExpiresAt: { lt: now } });
    expect(statusWhere('EXPIRES', now)).toEqual({
      licenceExpiresAt: { gte: now, lte: day('2026-07-15') },
    });
    expect(statusWhere('ACTIVE', now)).toEqual({ licenceExpiresAt: { gt: day('2026-07-15') } });
  });

  it('takes the date in Sri Lanka, not UTC', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-06-14T19:00:00Z'));
    expect(today()).toEqual(day('2026-06-15'));
    jest.useRealTimers();
  });
});
