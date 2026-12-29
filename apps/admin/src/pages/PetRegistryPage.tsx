import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminPets } from '../hooks/usePets';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import LoadMessage from '../components/ui/LoadMessage';
import Pagination from '../components/ui/Pagination';
import PetFilters, { type PetFilterState } from '../components/pets/PetFilters';
import PetRegistryTable from '../components/pets/PetRegistryTable';

const PER_PAGE = 10;

export default function PetRegistryPage() {
  const { t } = useTranslation('pets');
  const [filters, setFilters] = useState<PetFilterState>({ search: '', species: '', status: '', district: '' });
  const [page, setPage] = useState(1);
  // The API rejects empty filters, so unset ones are left out.
  const result = useAdminPets({
    page,
    limit: PER_PAGE,
    search: filters.search.trim() || undefined,
    species: filters.species || undefined,
    status: filters.status || undefined,
    district: filters.district || undefined,
  });

  const handleFilters = (f: PetFilterState) => { setFilters(f); setPage(1); };

  return (
    <div className="space-y-5">
      <h2 className="text-[15px] font-bold">{t('title')}</h2>
      <Card>
        <PetFilters value={filters} onChange={handleFilters} />
        {result.status !== 'ready' && <LoadMessage status={result.status} />}
        {result.status === 'ready' && (
          <>
            {result.data.data.length === 0
              ? <EmptyState message={t('empty')} />
              : <PetRegistryTable rows={result.data.data} />}
            <Pagination total={result.data.total} perPage={PER_PAGE} current={page} onChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
