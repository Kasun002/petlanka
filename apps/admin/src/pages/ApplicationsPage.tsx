import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApplicationList } from '../hooks/useApplications';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import LoadMessage from '../components/ui/LoadMessage';
import Pagination from '../components/ui/Pagination';
import ApplicationFilters, { type AppFilters } from '../components/applications/ApplicationFilters';
import ApplicationsTable from '../components/applications/ApplicationsTable';

const PER_PAGE = 10;

export default function ApplicationsPage() {
  const { t } = useTranslation('applications');
  const [filters, setFilters] = useState<AppFilters>({ search: '', status: 'PENDING', district: '' });
  const [page, setPage] = useState(1);
  // The API rejects empty filters, so unset ones are left out.
  const result = useApplicationList({
    page,
    limit: PER_PAGE,
    status: filters.status || undefined,
    search: filters.search.trim() || undefined,
    district: filters.district || undefined,
  });

  const handleFilters = (f: AppFilters) => { setFilters(f); setPage(1); };

  return (
    <div className="space-y-4">
      <h2 className="text-[15px] font-bold">{t('title')}</h2>
      <ApplicationFilters
        value={filters}
        counts={result.status === 'ready' ? result.data.counts : undefined}
        onChange={handleFilters}
      />
      <Card>
        {result.status !== 'ready' && <LoadMessage status={result.status} error={t('loadError')} />}
        {result.status === 'ready' && (
          <>
            {result.data.data.length === 0
              ? <EmptyState message={t('empty')} />
              : <ApplicationsTable rows={result.data.data} />}
            <Pagination total={result.data.total} perPage={PER_PAGE} current={page} onChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
