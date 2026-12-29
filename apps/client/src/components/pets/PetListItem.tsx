import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Pet } from '@petlanka/types';
import { formatDate } from '@petlanka/i18n';
import StatusBadge from '../ui/StatusBadge';
import PetAvatar from './PetAvatar';

export default function PetListItem({ pet }: Readonly<{ pet: Pet }>) {
  const { t, i18n } = useTranslation('pets');

  return (
    <Link
      to={`/pets/${pet.id}`}
      className="flex gap-3.5 bg-white rounded-2xl border border-black/5 shadow-sm p-3.5 md:flex-col md:p-5 hover:shadow-md transition-shadow"
    >
      <PetAvatar species={pet.species} className="w-14 h-14 rounded-[14px]" />
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2">
          <p className="flex-1 min-w-0 break-words font-bold text-[15px] leading-tight">{pet.name}</p>
          <StatusBadge status={pet.status} />
        </div>
        <p className="text-[12.5px] text-muted mt-1 mb-1.5 break-words">
          {t(`species.${pet.species}`)} · {pet.breed} · {t(pet.sterilised ? 'sterilised' : 'notSterilised')}
        </p>
        <p className="text-[12px] text-[#6E6A5F] md:pt-3 md:border-t md:border-black/[0.06]">
          {pet.licenceNumber && pet.licenceExpiresAt
            ? t('licenceLine', { number: pet.licenceNumber, date: formatDate(pet.licenceExpiresAt, i18n.resolvedLanguage) })
            : t('noLicence')}
        </p>
      </div>
    </Link>
  );
}
