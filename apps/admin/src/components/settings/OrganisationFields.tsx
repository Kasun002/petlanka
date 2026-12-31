import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { SETTINGS_LIMITS, SUPPORT_EMAIL_REGEX, SUPPORT_PHONE_REGEX, type AppSettings } from '@petlanka/types';
import Card from '../ui/Card';
import FormField from '../ui/FormField';
import { INPUT, LABEL } from './fields';

export default function OrganisationFields({ form }: Readonly<{ form: UseFormReturn<AppSettings> }>) {
  const { t } = useTranslation('settings');
  const { register, formState: { errors } } = form;
  const trim = (value: string) => value.trim();
  const fields = [
    {
      name: 'organisationName', type: 'text', max: SETTINGS_LIMITS.organisationName,
      rules: { setValueAs: trim, required: t('general.orgNameRequired') },
    },
    {
      name: 'supportEmail', type: 'email', max: 254,
      rules: { setValueAs: trim, pattern: { value: SUPPORT_EMAIL_REGEX, message: t('general.emailInvalid') } },
    },
    {
      name: 'supportPhone', type: 'tel', max: 20,
      rules: { setValueAs: trim, pattern: { value: SUPPORT_PHONE_REGEX, message: t('general.phoneInvalid') } },
    },
    { name: 'officeHours', type: 'text', max: SETTINGS_LIMITS.officeHours, rules: { setValueAs: trim } },
  ] as const;

  return (
    <Card className="p-5">
      <h3 className="text-[14.5px] font-bold mb-1">{t('general.title')}</h3>
      <p className="text-[12px] text-muted mb-3.5">{t('general.hint')}</p>
      <div className="grid sm:grid-cols-2 gap-3.5">
        {fields.map(({ name, type, max, rules }) => (
          <FormField key={name} error={errors[name]?.message}>
            <label className={LABEL}>
              {t(`general.${name}`)}
              <input type={type} maxLength={max} aria-invalid={!!errors[name]} className={`${INPUT} mt-1.5 font-normal`} {...register(name, rules)} />
            </label>
          </FormField>
        ))}
      </div>
    </Card>
  );
}
