import { useTranslation } from 'react-i18next';
import { useSettings } from '../../hooks/useSettings';

/** Shows only the contact details the organisation has set; nothing without any. */
export default function HelpCard() {
  const { t } = useTranslation('home');
  const settings = useSettings();
  if (settings.status !== 'ready') return null;
  const { organisationName, supportEmail, supportPhone, officeHours } = settings.data;
  if (!supportEmail && !supportPhone && !officeHours) return null;
  const link = 'font-semibold underline';

  return (
    <section className="rounded-2xl bg-primary p-[18px] text-white text-[12.5px] [overflow-wrap:anywhere]">
      <h2 className="text-[14px] font-bold mb-1">{t('help.title')}</h2>
      <p className="text-white/85 mb-3">{t('help.text', { organisation: organisationName })}</p>
      {supportPhone && <p><a className={link} href={`tel:${supportPhone.replace(/[^+\d]/g, '')}`}>{supportPhone}</a></p>}
      {supportEmail && <p><a className={link} href={`mailto:${supportEmail}`}>{supportEmail}</a></p>}
      {officeHours && <p className="mt-1">{officeHours}</p>}
    </section>
  );
}
