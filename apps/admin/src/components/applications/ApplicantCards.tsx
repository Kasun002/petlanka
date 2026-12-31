import { useTranslation } from 'react-i18next';
import type { AdminApplication } from '@petlanka/types';
import InfoCard from '../pets/InfoCard';

export default function ApplicantCards({ application }: Readonly<{ application: AdminApplication }>) {
  const { t } = useTranslation(['applications', 'pets']);
  const { applicant, pet } = application;
  const address = [applicant.streetAddress, applicant.city].filter(Boolean).join(', ');

  return (
    <>
      <InfoCard
        title={t('applicant.title')}
        rows={[
          [t('applicant.fullName'), applicant.fullName ?? '—'],
          [t('applicant.nic'), applicant.nic ?? '—'],
          [t('applicant.phone'), applicant.phone ?? '—'],
          [t('applicant.address'), address || '—'],
        ]}
      />
      <InfoCard
        title={t('pet.title')}
        rows={[
          [t('pet.name'), pet.name],
          [t('pet.speciesBreed'), `${t(`pets:species.${pet.species}`)} · ${pet.breed}`],
          [t('pet.sexColour'), [t(`pets:sex.${pet.sex}`), pet.colour].filter(Boolean).join(' · ')],
          [t('pet.microchip'), pet.microchip ?? '—'],
          [t('pet.sterilisation'), t(pet.sterilised ? 'pets:detail.yes' : 'pets:detail.no')],
          [t('pet.keptAt'), pet.city],
        ]}
      />
    </>
  );
}
