import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePets } from '../../hooks/usePets';
import LoadMessage from '../ui/LoadMessage';
import PetCard from './PetCard';

export default function HomePets() {
  const { t } = useTranslation(['home', 'pets']);
  const pets = usePets();

  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-[15px] font-bold">{t('myPets')}</h2>
        <Link to="/pets" className="text-[12.5px] text-primary font-semibold py-1 -my-1">{t('viewAll')}</Link>
      </div>
      {pets.status !== 'ready' && <LoadMessage status={pets.status} />}
      {pets.status === 'ready' && pets.data.length === 0 && (
        <p className="py-6 mb-5 text-center text-[13px] text-muted">{t('pets:noPets')}</p>
      )}
      {pets.status === 'ready' && pets.data.length > 0 && (
        // Mobile: horizontal scroll; Desktop: 2-col grid
        <div className="flex gap-3 overflow-x-auto pb-1.5 mb-5 md:overflow-visible md:grid md:grid-cols-2">
          {pets.data.map((pet) => <PetCard key={pet.id} pet={pet} />)}
        </div>
      )}
    </div>
  );
}
