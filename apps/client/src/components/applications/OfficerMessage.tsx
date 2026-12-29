import { useTranslation } from 'react-i18next';
import type { InfoRequest } from '@petlanka/types';

export default function OfficerMessage({ request }: Readonly<{ request: InfoRequest }>) {
  const { t } = useTranslation('applications');

  return (
    <section className="rounded-2xl border border-[#D9CCF2] bg-[#EFEAFB] p-4">
      <h2 className="mb-2 text-[12px] font-bold uppercase text-[#5B3FA8]">{t('officerMessage')}</h2>
      <p className="whitespace-pre-line text-[13px] leading-relaxed text-[#3A2E5C]">{request.message}</p>
    </section>
  );
}
