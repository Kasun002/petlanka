import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { MICROCHIP_REGEX } from '@petlanka/types';
import FormField from '../ui/FormField';
import SelectInput from '../ui/SelectInput';
import type { PetForm } from './petForm';

const INPUT = 'w-full h-[46px] border border-black/[0.14] rounded-xl px-3.5 bg-white text-sm focus:border-primary focus:outline-none';
const LABEL = 'block text-[13px] font-semibold text-[#4A4F4C] mb-1.5';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());

// Server limits. Order classes place the fields as the mobile and web designs do.
const TEXT_FIELDS = [
  { name: 'name', max: 50, cell: 'col-span-2 md:col-span-3 md:order-1' },
  { name: 'breed', max: 60, cell: 'md:col-span-2 md:order-3' },
  { name: 'colour', max: 40, cell: 'md:col-span-2 md:order-4' },
] as const;

export default function PetFields({ form }: Readonly<{ form: UseFormReturn<PetForm> }>) {
  const { t } = useTranslation('apply');
  const { register, formState: { errors } } = form;
  const trimmed = (value: string) => value.trim();

  return (
    <div className="grid grid-cols-2 md:grid-cols-6 gap-x-2.5 md:gap-x-3.5 gap-y-4">
      {TEXT_FIELDS.map(({ name, max, cell }) => (
        <div key={name} className={cell}>
          <FormField error={errors[name]?.message}>
            <label className={LABEL}>
              {t(`pet.${name}`)} *
              <input
                type="text"
                maxLength={max}
                aria-invalid={!!errors[name]}
                className={`${INPUT} mt-1.5 font-normal`}
                {...register(name, { setValueAs: trimmed, required: t(`pet.required.${name}`) })}
              />
            </label>
          </FormField>
        </div>
      ))}
      <div className="md:col-span-2 md:order-5">
        <FormField error={errors.sex?.message}>
          <label className={LABEL}>
            {t('pet.sex')} *
            <SelectInput className="h-[46px] mt-1.5 !border !border-black/[0.14] !py-0 font-normal" {...register('sex', { required: t('pet.required.sex') })}>
              <option value="">{t('pet.selectSex')}</option>
              <option value="Male">{t('pet.male')}</option>
              <option value="Female">{t('pet.female')}</option>
            </SelectInput>
          </label>
        </FormField>
      </div>
      <div className="md:col-span-2 md:order-6">
        <FormField error={errors.dob?.message}>
          <label className={LABEL}>
            {t('pet.dob')} *
            <input
              type="date"
              max={today()}
              aria-invalid={!!errors.dob}
              className={`${INPUT} mt-1.5 font-normal`}
              {...register('dob', {
                required: t('pet.required.dob'),
                validate: (value) => value <= today() || t('pet.futureDob'),
              })}
            />
          </label>
        </FormField>
      </div>
      <div className="col-span-2 md:col-span-3 md:order-2">
        <FormField error={errors.microchip?.message}>
          <label className={LABEL}>
            {t('pet.microchip')} *
            <input
              type="text"
              maxLength={30}
              aria-invalid={!!errors.microchip}
              className={`${INPUT} mt-1.5 font-normal`}
              {...register('microchip', {
                setValueAs: trimmed,
                required: t('pet.required.microchip'),
                pattern: { value: MICROCHIP_REGEX, message: t('pet.microchipInvalid') },
              })}
            />
          </label>
        </FormField>
      </div>
    </div>
  );
}
