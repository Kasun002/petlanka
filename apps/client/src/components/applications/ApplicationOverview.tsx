import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import type { LicenceApplication } from '@petlanka/types';
import Card from '../ui/Card';

export default function ApplicationOverview({ application }: Readonly<{ application: LicenceApplication }>) {
  const { t, i18n } = useTranslation(['applications', 'apply']);
  const date = (iso: string) => formatDate(iso, i18n.resolvedLanguage);

  const rows: [string, string][] = [
    [t('submittedOn'), date(application.submittedAt)],
    [t('updatedOn'), date(application.updatedAt)],
    [t('apply:licence.title'), t(`apply:licence.${application.licenceType}`)],
    [t('fee'), t('apply:amount', { amount: application.fee.toLocaleString('en-LK') })],
    [t('payment'), t(`apply:payment.${application.paymentMethod}`)],
  ];

  return (
    <Card className="p-4">
      <dl>
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 py-1.5 text-[12.5px]">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {application.mockPayment && <p className="mt-2 text-[11.5px] text-muted">{t('apply:success.mock')}</p>}
    </Card>
  );
}
