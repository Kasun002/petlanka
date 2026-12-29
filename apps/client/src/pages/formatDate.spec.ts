import { formatDate } from '@petlanka/i18n';

describe('formatDate', () => {
  it('uses the UI language for month names', () => {
    expect(formatDate('2027-01-31', 'en')).toBe('31 Jan 2027');
    expect(formatDate('2027-01-31', 'en', false)).toBe('31 Jan');
    expect(formatDate('2027-01-31', 'si')).toBe('2027 ජන 31');
    expect(formatDate('2027-01-31', 'si', false)).toBe('ජන 31');
    expect(formatDate('2027-01-31', 'ta')).toContain('ஜன');
  });
});
