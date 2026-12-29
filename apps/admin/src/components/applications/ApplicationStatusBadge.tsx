import { useTranslation } from 'react-i18next';
import type { ApplicationStatus } from '@petlanka/types';
import StatusBadge from '../ui/StatusBadge';

export default function ApplicationStatusBadge({ status }: Readonly<{ status: ApplicationStatus }>) {
  const { t } = useTranslation('applications');
  return <StatusBadge status={status} label={status === 'INFO_REQUIRED' ? t('infoRequested') : undefined} />;
}
