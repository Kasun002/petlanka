import { useWatch, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useClientProfile } from '../../hooks/useClientProfile';
import ChipGroup from './ChipGroup';
import PetFields from './PetFields';
import PhotoPicker from './PhotoPicker';
import type { PetForm } from './petForm';

interface Props {
  form: UseFormReturn<PetForm>;
  /** Whether the current fees are lower for a sterilised pet. */
  sterilisedDiscount: boolean;
  photo: File | null;
  onPhoto: (file: File | null) => void;
  onNext: (values: PetForm) => void;
}

export default function PetDetailsStep({ form, sterilisedDiscount, photo, onPhoto, onNext }: Readonly<Props>) {
  const { t } = useTranslation('apply');
  const name = useWatch({ control: form.control, name: 'name' });
  const profile = useClientProfile()?.profile;
  const address = [profile?.streetAddress, profile?.city].filter(Boolean).join(', ');

  return (
    <form noValidate onSubmit={form.handleSubmit(onNext)} className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-5 lg:items-start">
      <div className="space-y-[18px] md:bg-white md:rounded-2xl md:border md:border-black/5 md:shadow-sm md:p-[26px]">
        <ChipGroup
          legend={t('pet.type')}
          className="md:max-w-[280px]"
          field={form.register('species')}
          options={[{ value: 'Dog', label: t('species.Dog') }, { value: 'Cat', label: t('species.Cat') }]}
        />
        <PhotoPicker petName={name.trim()} file={photo} onPick={onPhoto} />
        <PetFields form={form} />
        <div>
          <ChipGroup
            legend={t('pet.sterilisation')}
            className="md:max-w-[340px]"
            field={form.register('sterilised')}
            options={[{ value: 'true', label: t('pet.sterilised') }, { value: 'false', label: t('pet.notSterilised') }]}
          />
          {sterilisedDiscount && <p className="mt-1.5 text-[11.5px] text-muted leading-relaxed">{t('pet.sterilisedHint')}</p>}
        </div>
      </div>
      <div className="space-y-3.5">
        {address && (
          <p className="rounded-2xl bg-[#EAF2FB] px-4 py-3.5 md:p-[18px] text-[12.5px] text-[#1D4ED8] leading-relaxed [overflow-wrap:anywhere]">
            <strong>{t('keptAt.label')}</strong> {t('keptAt.text', { address })}
          </p>
        )}
        <div className="hidden md:block bg-white rounded-2xl border border-black/5 shadow-sm p-5">
          <p className="text-[13px] font-bold mb-3">{t('next.title')}</p>
          <p className="text-[12.5px] text-[#6E6A5F] leading-relaxed">{t('next.text')}</p>
        </div>
        <button type="submit" className="w-full min-h-[52px] rounded-[14px] bg-primary text-white text-[15px] font-semibold hover:bg-primary-dark transition-colors">
          <span className="md:hidden">{t('pet.continueMobile')}</span>
          <span className="hidden md:inline">{t('pet.continueWeb')}</span>
        </button>
      </div>
    </form>
  );
}
