import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ADMIN_NAME_MAX, districts, RoleName } from '@petlanka/types';
import FormField from '../ui/FormField';
import SelectInput from '../ui/SelectInput';
import type { UserForm } from '../../hooks/useSaveUser';

interface Props {
  form: UseFormReturn<UserForm>;
  isEdit: boolean;
  isSelf: boolean;
}

const inp = 'mt-1.5 w-full h-10 rounded-[9px] border border-black/[0.12] px-3 text-[13px] font-normal bg-white focus:outline-none focus:border-primary disabled:bg-surface disabled:text-muted';
const lbl = 'block text-[12.5px] font-semibold';

export default function UserFields({ form, isEdit, isSelf }: Readonly<Props>) {
  const { t } = useTranslation(['users', 'common']);
  const { register, formState: { errors } } = form;
  const required = t('common:validation.required');
  const name = { required, validate: (v: string) => v.trim() !== '' || required, maxLength: ADMIN_NAME_MAX };

  return (
    <>
      {(['firstName', 'lastName'] as const).map((field) => (
        <FormField key={field} error={errors[field]?.message}>
          <label className={lbl}>
            {t(`form.${field}`)}
            <input className={inp} maxLength={ADMIN_NAME_MAX} {...register(field, name)} />
          </label>
        </FormField>
      ))}
      <FormField error={errors.email?.message}>
        <label className={lbl}>
          {t('form.email')}
          <input
            type="email"
            className={inp}
            maxLength={254}
            disabled={isEdit}
            {...register('email', isEdit ? {} : {
              required,
              pattern: { value: /^\s*[^\s@]+@[^\s@]+\.[^\s@]+\s*$/, message: t('common:validation.invalidEmail') },
            })}
          />
        </label>
      </FormField>
      <FormField error={errors.role?.message}>
        <label className={`${lbl} [&>div]:block [&>div]:mt-1.5`}>
          {t('form.role')}
          {/* Nobody changes their own role; a disabled field is left out of the submitted values. */}
          <SelectInput className="h-10 w-full font-normal" disabled={isSelf} {...register('role', { required: isSelf ? false : required })}>
            <option value="">{t('form.rolePlaceholder')}</option>
            {Object.values(RoleName).map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
          </SelectInput>
        </label>
        {isSelf && <p className="mt-1 text-[11.5px] text-muted">{t('form.ownRole')}</p>}
      </FormField>
      <label className={`${lbl} [&>div]:block [&>div]:mt-1.5`}>
        {t('form.district')}
        <SelectInput className="h-10 w-full font-normal" {...register('district')}>
          <option value="">{t('form.noDistrict')}</option>
          {districts.map((d) => <option key={d.id} value={d.name_en}>{d.name_en}</option>)}
        </SelectInput>
      </label>
    </>
  );
}
