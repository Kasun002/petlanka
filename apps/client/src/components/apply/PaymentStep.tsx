import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LicenceFees, LicenceType, PaymentMethod } from '@petlanka/types';
import LicenceTypeCard from './LicenceTypeCard';
import DocumentRow from './DocumentRow';
import PaymentMethodCard from './PaymentMethodCard';
import OrderSummary from './OrderSummary';
import { DOCUMENT_TYPES, PHOTO_TYPES } from './fileCheck';
import type { PetDetails } from './petForm';
import type { Choices } from '../../hooks/useApplication';

interface Props {
  fees: LicenceFees;
  pet: PetDetails;
  choices: Choices;
  onChange: (change: Partial<Choices>) => void;
  isSubmitting: boolean;
  progress: number;
  error: string | null;
  onSubmit: () => void;
}

export default function PaymentStep({ fees, pet, choices, onChange, isSubmitting, progress, error, onSubmit }: Readonly<Props>) {
  const { t } = useTranslation('apply');
  const [missing, setMissing] = useState(false);
  const submit = () => (choices.vaccination ? onSubmit() : setMissing(true));

  return (
    <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5 lg:items-start">
      <div className="space-y-4">
        <LicenceTypeCard
          fees={fees}
          value={choices.licenceType}
          sterilised={pet.sterilised}
          onChange={(licenceType: LicenceType) => onChange({ licenceType })}
        />
        <div className="bg-white rounded-2xl border border-black/5 shadow-sm p-4 md:p-[22px]">
          <p className="text-[13px] font-bold mb-1">{t('documents.title')}</p>
          <p className="text-[11.5px] text-muted">{t('documents.hint')}</p>
          <DocumentRow label={t('documents.vaccination')} file={choices.vaccination} types={DOCUMENT_TYPES} onPick={(vaccination) => onChange({ vaccination })} />
          <DocumentRow label={t('documents.photo', { name: pet.name })} file={choices.photo} types={PHOTO_TYPES} onPick={(photo) => onChange({ photo })} />
          {missing && !choices.vaccination && (
            <p role="alert" className="mt-2 text-xs text-[#C0362C]">{t('documents.vaccinationRequired')}</p>
          )}
        </div>
        <PaymentMethodCard value={choices.paymentMethod} onChange={(paymentMethod: PaymentMethod) => onChange({ paymentMethod })} />
      </div>
      <OrderSummary fees={fees} pet={pet} licenceType={choices.licenceType} isSubmitting={isSubmitting} progress={progress} error={error} onSubmit={submit} />
    </div>
  );
}
