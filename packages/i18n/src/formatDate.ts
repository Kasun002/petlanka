// Chromium has no Sinhala Intl data (si-LK falls back to English), so the month names are here.
const SI_MONTHS = ['ජන', 'පෙබ', 'මාර්තු', 'අප්‍රේල්', 'මැයි', 'ජූනි', 'ජූලි', 'අගෝ', 'සැප්', 'ඔක්', 'නොවැ', 'දෙසැ'];

/** `YYYY-MM-DD` or ISO date-time, shown as the Sri Lanka calendar day in the UI language. */
export function formatDate(date: string, language?: string, withYear = true): string {
  const value = new Date(date);
  const timeZone = 'Asia/Colombo';
  if (language === 'si') {
    const parts = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'numeric', year: 'numeric', timeZone }).formatToParts(value);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
    return [withYear && part('year'), SI_MONTHS[Number(part('month')) - 1], part('day')].filter(Boolean).join(' ');
  }
  const locale = language === 'ta' ? 'ta-LK' : 'en-GB';
  return value.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: withYear ? 'numeric' : undefined, timeZone });
}

/** `YYYY-MM` as a short month name in the UI language. */
export function formatMonth(month: string, language?: string): string {
  const value = new Date(`${month}-01T00:00:00Z`);
  if (language === 'si') return SI_MONTHS[value.getUTCMonth()] ?? month;
  return value.toLocaleDateString(language === 'ta' ? 'ta-LK' : 'en-GB', { month: 'short', timeZone: 'UTC' });
}
