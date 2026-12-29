import { useTranslation } from 'react-i18next';
import type { Pet } from '@petlanka/types';
import { useClientProfile } from '../../hooks/useClientProfile';
import { formatDate } from '@petlanka/i18n';
import PetAvatar from './PetAvatar';

const PILL = {
  ACTIVE: 'text-[#1E8A5F] bg-[#E5F5EC]',
  EXPIRES: 'text-[#B4740C] bg-[#FCF0DA]',
  PENDING: 'text-[#B4740C] bg-[#FCF0DA]',
  EXPIRED: 'text-[#C0362C] bg-[#FBE9E7]',
};

export default function PetInfoCard({ pet }: Readonly<{ pet: Pet }>) {
  const { t, i18n } = useTranslation('pets');
  // The pet is always the signed-in client's own. Shown in the web design only.
  const owner = useClientProfile().profile?.fullName;

  const rows: [string, string | null | undefined, string?][] = [
    ['licenceNumber', pet.licenceNumber],
    ['microchip', pet.microchip ?? t('noMicrochip')],
    ['sterilisation', t(pet.sterilised ? 'sterilised' : 'notSterilised')],
    ['licenceType', pet.licenceType && t(`types.${pet.licenceType}`)],
    ['issued', pet.licenceIssuedAt && formatDate(pet.licenceIssuedAt, i18n.resolvedLanguage)],
    ['expires', pet.licenceExpiresAt && formatDate(pet.licenceExpiresAt, i18n.resolvedLanguage)],
    ['dob', formatDate(pet.dob, i18n.resolvedLanguage)],
    ['keptAt', pet.city],
    ['owner', owner, 'hidden md:flex'],
  ];

  return (
    <div className="bg-white rounded-2xl border border-black/5 shadow-sm p-5 md:p-7">
      <div className="flex flex-col items-center text-center gap-3 mb-5 md:flex-row md:text-left md:gap-[18px]">
        <PetAvatar species={pet.species} className="w-[72px] h-[72px] rounded-[20px]" iconSize={32} />
        <div className="min-w-0 max-w-full break-words">
          <h2 className="text-[20px] md:text-[24px] font-bold font-display leading-tight">{pet.name}</h2>
          <p className="text-[13px] text-muted mt-1 mb-2.5">
            {t(`species.${pet.species}`)} · {pet.breed} · {t(`sex.${pet.sex}`)}
          </p>
          <span className={`inline-block text-[12px] font-bold px-3 py-1 rounded-lg ${PILL[pet.status]}`}>
            {t(`pill.${pet.status}`)}
          </span>
        </div>
      </div>
      <dl className="pt-3 border-t border-black/[0.08] md:grid md:grid-cols-2 md:gap-x-8">
        {rows.map(([label, value, className = 'flex']) =>
          value ? (
            <div key={label} className={`${className} justify-between gap-3 py-2`}>
              <dt className="text-[12px] text-muted">{t(label)}</dt>
              <dd className="text-[12.5px] font-semibold text-right min-w-0 break-words">{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </div>
  );
}
