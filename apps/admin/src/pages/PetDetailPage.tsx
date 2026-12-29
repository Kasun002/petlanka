import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAdminPet } from '../hooks/usePets';
import LoadMessage from '../components/ui/LoadMessage';
import PetDetailCard from '../components/pets/PetDetailCard';

export default function PetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation('pets');

  const result = useAdminPet(id);

  if (result.status !== 'ready') return <LoadMessage status={result.status} />;
  const pet = result.data;
  if (!pet) {
    return <p className="py-24 text-center text-muted text-[13px]">{t('notFound')}</p>;
  }

  return (
    <div className="space-y-5">
      <button
        onClick={() => navigate('/pets')}
        className="flex items-center gap-1.5 text-[13px] text-primary font-semibold hover:underline"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
          <path d="M9 3L4 7l5 4" />
        </svg>
        {t('title')}
      </button>
      <h2 className="text-[15px] font-bold">{t('detail.title')}</h2>
      <div className="max-w-lg">
        <PetDetailCard pet={pet} />
      </div>
    </div>
  );
}
