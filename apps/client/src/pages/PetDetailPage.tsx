import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePet } from '../hooks/usePets';
import LoadMessage from '../components/ui/LoadMessage';
import PetInfoCard from '../components/pets/PetInfoCard';
import ApplicationHistory from '../components/pets/ApplicationHistory';

export default function PetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation('pets');
  const result = usePet(id);
  const pet = result.status === 'ready' ? result.data : null;

  return (
    <div className="px-5 pt-4 pb-6 md:max-w-[1180px] md:mx-auto md:px-10 md:pt-8">
      <Link to="/pets" className="inline-flex items-center gap-2 text-[13px] text-[#6E6A5F] font-semibold py-1 -mt-1 mb-3">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
          <path d="M15 19l-7-7 7-7" />
        </svg>
        <span className="hidden md:inline">{t('backToPets')}</span>
        <span className="md:hidden">{t('title')}</span>
      </Link>
      <h1 className="md:sr-only text-[17px] font-bold font-display mb-4">{t('detailTitle')}</h1>

      {result.status !== 'ready' && <LoadMessage status={result.status} />}
      {result.status === 'ready' && !pet && <p className="py-10 text-center text-[14px] text-muted">{t('notFound')}</p>}
      {pet && (
        <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5 lg:items-start">
          <PetInfoCard pet={pet} />
          <div className="space-y-3">
            <ApplicationHistory petId={pet.id} />
          </div>
        </div>
      )}
    </div>
  );
}
