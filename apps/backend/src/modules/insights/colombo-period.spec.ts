import { monthKey, monthStart, yearStart } from './colombo-period';

const at = (iso: string): Date => new Date(iso);

describe('Asia/Colombo periods', () => {
  it.each([
    ['2027-02-28T18:29:59.999Z', '2027-01-31T18:30:00.000Z', '2027-02'],
    ['2027-02-28T18:30:00.000Z', '2027-02-28T18:30:00.000Z', '2027-03'],
  ])('month of %s starts at local midnight', (now, start, key) => {
    expect(monthStart(at(now)).toISOString()).toBe(start);
    expect(monthKey(monthStart(at(now)))).toBe(key);
  });

  it('steps months across a year end', () => {
    const now = at('2027-01-15T00:00:00Z');
    expect(monthKey(monthStart(now, -5))).toBe('2026-08');
    expect(monthStart(now, 1).toISOString()).toBe('2027-01-31T18:30:00.000Z');
  });

  it.each([
    ['2026-12-31T18:29:59.999Z', '2025-12-31T18:30:00.000Z'],
    ['2026-12-31T18:30:00.000Z', '2026-12-31T18:30:00.000Z'],
  ])('year of %s', (now, start) => {
    expect(yearStart(at(now)).toISOString()).toBe(start);
  });
});
