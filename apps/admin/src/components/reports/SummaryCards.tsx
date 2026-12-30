import { useTranslation } from 'react-i18next';
import type { AdminReport } from '@petlanka/types';
import { formatAmount } from '../../utils/amount';
import StatCard from '../dashboard/StatCard';

export default function SummaryCards({ summary }: Readonly<{ summary: AdminReport['summary'] }>) {
  const { t, i18n } = useTranslation(['reports', 'dashboard', 'applications']);
  const language = i18n.resolvedLanguage;
  const { totalApplications, approved, averageProcessingDays: days, revenueYearToDate: revenue } = summary;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard icon="pending" tone="teal" value={totalApplications.toLocaleString(language)} label={t('summary.total')} />
      <StatCard icon="licences" tone="green" value={approved.toLocaleString(language)} label={t('summary.approved')} />
      <StatCard
        icon="pending"
        tone="blue"
        value={days === null ? '—' : t('days', { count: days })}
        label={t('summary.processing')}
      />
      <StatCard
        icon="revenue"
        tone="amber"
        value={t('applications:licence.amount', { amount: formatAmount(revenue.amount, language) })}
        label={t('summary.revenueYtd')}
        note={revenue.testData ? t('dashboard:testData') : undefined}
      />
    </div>
  );
}
