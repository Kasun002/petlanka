import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { AdminPet } from '@petlanka/types';
import { formatDate } from '@petlanka/i18n';
import Card from '../ui/Card';
import StatusBadge from '../ui/StatusBadge';
import InfoCard from './InfoCard';

export default function PetDetailCard({ pet }: Readonly<{ pet: AdminPet }>) {
  const { t, i18n } = useTranslation('pets');
  const or = (value: string | null) => value ?? t('none');
  const date = (value: string | null) => (value ? formatDate(value, i18n.resolvedLanguage) : t('none'));

  return (
    <div className="space-y-4">
      <Card className="p-5 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-bold">{pet.name}</h3>
          <p className="text-[12px] text-muted mt-0.5">{or(pet.licenceNumber)}</p>
        </div>
        <StatusBadge status={pet.status} />
      </Card>

      <InfoCard
        title={t('detail.basicInfo')}
        rows={[
          [t('table.species'), t(`species.${pet.species}`)],
          [t('table.breed'), pet.breed],
          [t('detail.sex'), t(`sex.${pet.sex}`)],
          [t('detail.colour'), or(pet.colour)],
          [t('detail.dob'), formatDate(pet.dob, i18n.resolvedLanguage)],
          [t('detail.microchip'), or(pet.microchip)],
          [t('detail.sterilisation'), t(pet.sterilised ? 'detail.yes' : 'detail.no')],
          [t('detail.keptAt'), pet.city],
          [t('table.district'), pet.district],
        ]}
      />

      <InfoCard
        title={t('detail.licenceInfo')}
        rows={[
          [t('detail.licenceNumber'), or(pet.licenceNumber)],
          [t('detail.licenceType'), pet.licenceType ? t(`types.${pet.licenceType}`) : t('none')],
          [t('detail.issued'), date(pet.licenceIssuedAt)],
          [t('detail.expiry'), date(pet.licenceExpiresAt)],
          [t('detail.registered'), formatDate(pet.registeredAt, i18n.resolvedLanguage)],
        ]}
      />

      <InfoCard title={t('detail.ownerInfo')} rows={[[t('table.owner'), or(pet.owner.fullName)]]}>
        <Link to="/owners" className="inline-block mt-3 text-[12.5px] text-primary font-semibold hover:underline">
          {t('detail.viewOwner')} →
        </Link>
      </InfoCard>
    </div>
  );
}
