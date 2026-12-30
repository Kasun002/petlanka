import { useTranslation } from 'react-i18next';
import { useDashboard } from '../hooks/useInsights';
import { formatAmount } from '../utils/amount';
import LoadMessage from '../components/ui/LoadMessage';
import StatCard from '../components/dashboard/StatCard';
import ApplicationsTable from '../components/dashboard/ApplicationsTable';

export default function DashboardPage() {
  const { t, i18n } = useTranslation(['dashboard', 'applications']);
  const result = useDashboard();
  if (result.status !== 'ready') return <LoadMessage status={result.status} error={t('loadError')} />;

  const { registeredPets, activeLicences, pendingApplications, revenueThisMonth, recentApplications } = result.data;
  const count = (n: number) => n.toLocaleString(i18n.resolvedLanguage);

  return (
    <div>
      <div className={`grid grid-cols-2 gap-4 mb-[22px] ${revenueThisMonth ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        <StatCard icon="pets" tone="teal" value={count(registeredPets)} label={t('stats.pets')} />
        <StatCard icon="licences" tone="green" value={count(activeLicences)} label={t('stats.licences')} />
        <StatCard icon="pending" tone="amber" value={count(pendingApplications)} label={t('stats.pending')} />
        {revenueThisMonth && (
          <StatCard
            icon="revenue"
            tone="blue"
            value={t('applications:licence.amount', { amount: formatAmount(revenueThisMonth.amount, i18n.resolvedLanguage) })}
            label={t('stats.revenue')}
            note={revenueThisMonth.testData ? t('testData') : undefined}
          />
        )}
      </div>
      <ApplicationsTable applications={recentApplications} />
    </div>
  );
}
