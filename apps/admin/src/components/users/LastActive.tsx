import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';

/** Own wording, not Intl.RelativeTimeFormat: Chromium has no Sinhala data. */
export default function LastActive({ at }: Readonly<{ at: string | null }>) {
  const { t, i18n } = useTranslation('users');
  if (!at) return <>{t('lastActive.never')}</>;

  const minutes = Math.floor((Date.now() - new Date(at).getTime()) / 60_000);
  if (minutes < 1) return <>{t('lastActive.now')}</>;
  if (minutes < 60) return <>{t('lastActive.minutes', { count: minutes })}</>;
  if (minutes < 24 * 60) return <>{t('lastActive.hours', { count: Math.floor(minutes / 60) })}</>;
  return <>{formatDate(at, i18n.resolvedLanguage)}</>;
}
