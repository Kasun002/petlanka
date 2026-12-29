import { useForm, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { NIC_REGEX, type ClientProfile, type UpdateClientProfileRequest } from '@petlanka/types';
import FormField from '../ui/FormField';
import AddressFields, { type AddressValue } from '../auth/AddressFields';
import { validateAddress } from '../auth/validateAddress';
import { isNicInUse } from '../../services/api/errors';

interface Props {
  profile: ClientProfile;
  onSave: (update: UpdateClientProfileRequest) => Promise<void>;
  onDone: () => void;
}

interface EditForm {
  fullName: string;
  nic: string;
  address: AddressValue;
}

const INPUT_CLS = 'mt-1 w-full border-2 border-gray-200 rounded-xl px-3 py-3 text-sm text-gray-900 bg-white focus:border-primary focus:outline-none read-only:bg-surface read-only:text-muted';
const LABEL_CLS = 'block text-xs text-muted';

export default function ProfileEditForm({ profile, onSave, onDone }: Readonly<Props>) {
  const { t } = useTranslation('profile');
  const { t: tAuth } = useTranslation('auth');
  const { register, handleSubmit, control, setError, formState: { errors, isSubmitting } } = useForm<EditForm>({
    defaultValues: {
      fullName: profile.fullName ?? '',
      nic: profile.nic ?? '',
      address: {
        province: profile.province ?? '',
        district: profile.district ?? '',
        city: profile.city ?? '',
        streetAddress: profile.streetAddress ?? '',
      },
    },
  });

  // phone and email are login identifiers: shown, never sent.
  const onSubmit = handleSubmit(async ({ fullName, nic, address }) => {
    try {
      await onSave({ fullName, nic, ...address });
      onDone();
    } catch (error) {
      if (isNicInUse(error)) setError('nic', { message: tAuth('register.nicInUse') });
      else setError('root', { message: t('saveFailed') });
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-3 md:max-w-[620px]" noValidate>
      <FormField error={errors.fullName?.message}>
        <label className={LABEL_CLS}>
          {t('fullName')}
          <input
            type="text"
            className={INPUT_CLS}
            {...register('fullName', {
              required: tAuth('register.fullNameRequired'),
              minLength: { value: 2, message: tAuth('register.fullNameMin') },
            })}
          />
        </label>
      </FormField>

      <FormField error={errors.nic?.message}>
        <label className={LABEL_CLS}>
          {t('nic')}
          <input
            type="text"
            className={INPUT_CLS}
            {...register('nic', {
              required: tAuth('register.nicRequired'),
              pattern: { value: NIC_REGEX, message: tAuth('register.nicInvalid') },
            })}
          />
        </label>
      </FormField>

      {(['phone', 'email'] as const).map((key) => profile[key] && (
        <label key={key} className={LABEL_CLS}>
          {t(key)}
          <input value={profile[key]} readOnly className={INPUT_CLS} />
        </label>
      ))}

      <FormField error={errors.address?.message}>
        <Controller
          name="address"
          control={control}
          rules={{ validate: validateAddress(tAuth) }}
          render={({ field }) => <AddressFields value={field.value} onChange={field.onChange} />}
        />
      </FormField>

      {errors.root && <p role="alert" className="text-sm text-red-500">{errors.root.message}</p>}

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onDone}
          className="flex-1 border-2 border-gray-200 text-gray-700 py-4 rounded-2xl text-base font-semibold hover:border-gray-300 transition-colors"
        >
          {t('cancel')}
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex-1 bg-primary text-white py-4 rounded-2xl text-base font-semibold hover:bg-primary-dark disabled:opacity-60 transition-colors"
        >
          {isSubmitting ? t('saving') : t('save')}
        </button>
      </div>
    </form>
  );
}
