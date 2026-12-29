import { useTranslation } from 'react-i18next';
import type { ApplicationStatus } from '@petlanka/types';
import StatusBadge from './StatusBadge';

/** A pending application reads "Under Review"; a pending pet reads "Pending". */
export default function ApplicationStatusBadge({ status }: Readonly<{ status: ApplicationStatus }>) {
  const { t } = useTranslation('common');
  const shown = status === 'PENDING' ? 'REVIEW' : status;
  return <StatusBadge status={shown} label={t(`status.${shown}`)} />;
}
