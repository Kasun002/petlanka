import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import type { AdminApplication } from '@petlanka/types';
import InfoCard from '../pets/InfoCard';

export default function LicenceFeeCard({ application }: Readonly<{ application: AdminApplication }>) {
  const { t, i18n } = useTranslation(['applications', 'pets']);
  const { pet, licenceType } = application;

  const rows: [string, string][] = [
    [t('licence.type'), `${t(`pets:types.${licenceType}`)}, ${t(pet.sterilised ? 'pets:detail.yes' : 'pets:detail.no')}`],
    [t('licence.fee'), t('licence.amount', { amount: application.fee.toLocaleString('en-LK') })],
    [t('licence.payment'), t(application.mockPayment ? 'licence.testPayment' : 'licence.received')],
  ];
  if (application.status === 'APPROVED' && pet.licenceNumber) {
    rows.push([t('licence.number'), pet.licenceNumber]);
    if (pet.licenceExpiresAt) {
      rows.push([t('licence.expires'), formatDate(pet.licenceExpiresAt, i18n.resolvedLanguage)]);
    }
  }

  return <InfoCard title={t('licence.title')} rows={rows} />;
}
