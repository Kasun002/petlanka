import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOwners } from '../hooks/useInsights';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import LoadMessage from '../components/ui/LoadMessage';
import Pagination from '../components/ui/Pagination';
import OwnerFilters, { type OwnerFilterState } from '../components/owners/OwnerFilters';
import OwnersTable from '../components/owners/OwnersTable';

const PER_PAGE = 10;

export default function OwnersPage() {
  const { t } = useTranslation('owners');
  const [filters, setFilters] = useState<OwnerFilterState>({ search: '', district: '', status: '' });
  const [page, setPage] = useState(1);
  // The API rejects empty filters, so unset ones are left out.
  const result = useOwners({
    page,
    limit: PER_PAGE,
    search: filters.search.trim() || undefined,
    district: filters.district || undefined,
    status: filters.status || undefined,
  });

  const handleFilters = (f: OwnerFilterState) => { setFilters(f); setPage(1); };

  return (
    <div className="space-y-5">
      <h2 className="text-[15px] font-bold">{t('title')}</h2>
      <Card>
        <OwnerFilters value={filters} onChange={handleFilters} />
        {result.status !== 'ready' && <LoadMessage status={result.status} error={t('loadError')} />}
        {result.status === 'ready' && (
          <>
            {result.data.data.length === 0
              ? <EmptyState message={t('empty')} />
              : <OwnersTable rows={result.data.data} />}
            <Pagination total={result.data.total} perPage={PER_PAGE} current={page} onChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
