import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LicenceApplication } from '@petlanka/types';

/** Shown while an application waits for the applicant. */
export default function ActionNeededCard({ application }: Readonly<{ application: LicenceApplication }>) {
  const { t } = useTranslation('applications');

  return (
    <section className="rounded-2xl border border-[#D9CCF2] bg-[#EFEAFB] p-4 [overflow-wrap:anywhere]">
      <h2 className="text-[13.5px] font-bold text-[#5B3FA8]">{t('actionNeeded')}</h2>
      <p className="mt-1 mb-3 text-[12.5px] text-[#3A2E5C]">
        {t('actionNeededText', { pet: application.pet.name, number: application.number })}
      </p>
      <Link
        to={`/applications/${application.id}/respond`}
        className="flex items-center justify-center min-h-[44px] rounded-xl bg-[#5B3FA8] px-4 text-[13.5px] font-semibold text-white"
      >
        {t('respond')}
      </Link>
    </section>
  );
}
