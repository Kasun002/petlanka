import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Pet } from '@petlanka/types';
import { formatDate } from '@petlanka/i18n';
import PetAvatar from '../pets/PetAvatar';
import StatusBadge from '../ui/StatusBadge';

export default function PetCard({ pet }: Readonly<{ pet: Pet }>) {
  const { t, i18n } = useTranslation('pets');
  // Home shows the date itself for an expiring licence, without the year.
  const expiry =
    pet.status === 'EXPIRES' && pet.licenceExpiresAt
      ? t('expiresOn', { date: formatDate(pet.licenceExpiresAt, i18n.resolvedLanguage, false) })
      : undefined;

  return (
    <Link
      to={`/pets/${pet.id}`}
      className="block bg-white rounded-2xl shadow-sm border border-black/5 p-3.5 flex-shrink-0 min-w-[150px] max-w-[220px] md:max-w-none md:min-w-0 md:flex md:gap-3.5 md:items-start md:p-[18px]"
    >
      <PetAvatar species={pet.species} className="w-[52px] h-[52px] rounded-[14px] mb-2.5 md:mb-0" />
      <div className="min-w-0 break-words">
        <p className="font-bold text-[14px]">{pet.name}</p>
        <p className="text-[11.5px] text-muted mt-0.5 mb-2">
          <span className="hidden md:inline">{t(`species.${pet.species}`)} · </span>
          {pet.breed}
        </p>
        <StatusBadge status={pet.status} label={expiry} />
      </div>
    </Link>
  );
}
