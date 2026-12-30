import { useTranslation } from 'react-i18next';
import { useReport } from '../hooks/useInsights';
import Card from '../components/ui/Card';
import LoadMessage from '../components/ui/LoadMessage';
import SummaryCards from '../components/reports/SummaryCards';
import MonthlyBarChart from '../components/reports/MonthlyBarChart';
import DistrictTable from '../components/reports/DistrictTable';

export default function ReportsPage() {
  const { t } = useTranslation('reports');
  const result = useReport();

  return (
    <div className="space-y-5">
      <h2 className="text-[15px] font-bold">{t('title')}</h2>
      {result.status !== 'ready' && <LoadMessage status={result.status} error={t('loadError')} />}
      {result.status === 'ready' && (
        <>
          <SummaryCards summary={result.data.summary} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-6 min-w-0">
              <MonthlyBarChart data={result.data.monthly} />
            </Card>
            <Card className="p-6 min-w-0">
              <DistrictTable data={result.data.byDistrict} />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
