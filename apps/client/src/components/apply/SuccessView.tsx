import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LicenceApplication } from '@petlanka/types';
import ApplicationStatusBadge from '../ui/ApplicationStatusBadge';

export default function SuccessView({ application }: Readonly<{ application: LicenceApplication }>) {
  const { t } = useTranslation('apply');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const rows = [
    { label: t('success.number'), value: application.number },
    { label: t('success.pet'), value: `${application.pet.name} · ${t(`species.${application.pet.species}`)}` },
    { label: t('success.amount'), value: t('amount', { amount: application.fee.toLocaleString('en-US') }) },
  ];

  return (
    <div className="px-5 pt-14 pb-6 text-center md:max-w-[520px] md:mx-auto md:px-5">
      <div className="w-[88px] h-[88px] mx-auto mb-5 rounded-full bg-[#E5F5EC] flex items-center justify-center">
        <svg aria-hidden="true" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#1E8A5F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block">
          <circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6" />
        </svg>
      </div>
      <h1 ref={heading} tabIndex={-1} className="text-[23px] md:text-[26px] font-bold font-display mb-2 outline-none">{t('success.heading')}</h1>
      <p className="text-[13.5px] md:text-[14.5px] text-[#6E6A5F] leading-relaxed mb-6">
        {!application.mockPayment && `${t('success.paid')} `}{t('success.review')}
      </p>
      <dl className="bg-white rounded-2xl border border-black/5 shadow-sm px-[18px] py-3 md:px-[22px] md:py-4 text-[13px]">
        {rows.map(({ label, value }) => (
          <div key={label} className="flex justify-between gap-4 py-2 border-b border-black/[0.06]">
            <dt className="text-muted">{label}</dt>
            <dd className="font-bold text-right break-all">{value}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 py-2">
          <dt className="text-muted">{t('success.status')}</dt>
          <dd><ApplicationStatusBadge status={application.status} /></dd>
        </div>
      </dl>
      {application.mockPayment && <p className="mt-3.5 text-[11.5px] text-muted">{t('success.mock')}</p>}
      <Link to="/home" className="mt-6 flex items-center justify-center min-h-[52px] rounded-[14px] bg-primary text-white text-[15px] font-semibold hover:bg-primary-dark transition-colors">
        {t('success.backHome')}
      </Link>
    </div>
  );
}
