import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { AdminPet } from '@petlanka/types';
import { formatDate } from '@petlanka/i18n';
import StatusBadge from '../ui/StatusBadge';

const COLUMNS = ['licenceNumber', 'name', 'owner', 'speciesBreed', 'district', 'expiry', 'status'];
const td = 'px-4 py-3.5';

export default function PetRegistryTable({ rows }: Readonly<{ rows: AdminPet[] }>) {
  const { t, i18n } = useTranslation('pets');

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="text-[11.5px] text-muted border-b border-black/[0.06]">
            {COLUMNS.map((c) => <th key={c} className="px-4 py-3 font-semibold text-left">{t(`table.${c}`)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((pet) => (
            <tr key={pet.id} className="border-b border-black/[0.04] last:border-0 hover:bg-surface/50 transition-colors">
              <td className={`${td} text-muted`}>{pet.licenceNumber ?? t('none')}</td>
              <td className={`${td} font-semibold`}>
                <Link to={`/pets/${pet.id}`} className="text-gray-900 hover:text-primary hover:underline">{pet.name}</Link>
              </td>
              <td className={`${td} text-gray-700`}>{pet.owner.fullName ?? t('none')}</td>
              <td className={`${td} text-gray-700`}>{t(`species.${pet.species}`)} · {pet.breed}</td>
              <td className={`${td} text-gray-600`}>{pet.district}</td>
              <td className={`${td} text-gray-600`}>{pet.licenceExpiresAt ? formatDate(pet.licenceExpiresAt, i18n.resolvedLanguage) : t('none')}</td>
              <td className={td}><StatusBadge status={pet.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
