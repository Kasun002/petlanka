import { useForm, Controller } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NIC_REGEX, type OtpVerifyRouteState } from '@petlanka/types';
import AddressFields, { type AddressValue } from '../../components/auth/AddressFields';
import TermsCheckbox from '../../components/auth/TermsCheckbox';
import { validateAddress } from '../../components/auth/validateAddress';
import FormField from '../../components/ui/FormField';
import { registerClient } from '../../services/api/auth';
import { isNicInUse } from '../../services/api/errors';

interface RegisterForm {
  fullName: string;
  nic: string;
  address: AddressValue;
  terms: boolean;
}

const EMPTY_ADDRESS: AddressValue = { province: '', district: '', city: '', streetAddress: '' };
const INPUT_CLS = 'w-full border-2 border-gray-200 rounded-xl px-3 py-3 text-sm focus:border-primary focus:outline-none';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { t } = useTranslation('auth');
  const { t: tProfile } = useTranslation('profile');
  // The identifier just verified by OTP; read-only and not part of the register body.
  const identity = useLocation().state as OtpVerifyRouteState | null;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    defaultValues: {
      fullName: '',
      nic: '',
      address: EMPTY_ADDRESS,
      terms: false,
    },
  });

  const onSubmit = handleSubmit(async ({ fullName, nic, address }) => {
    try {
      await registerClient({ fullName, nic, ...address });
      navigate('/home', { replace: true });
    } catch (error) {
      if (isNicInUse(error)) setError('nic', { message: t('register.nicInUse') });
      else setError('root', { message: t('register.failed') });
    }
  });

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('register.title')}</h1>
          <p className="mt-1 text-sm text-gray-500">{t('register.subtitle')}</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <FormField error={errors.fullName?.message}>
            <input
              type="text"
              placeholder={t('register.fullName')}
              className={INPUT_CLS}
              {...register('fullName', {
                required: t('register.fullNameRequired'),
                minLength: { value: 2, message: t('register.fullNameMin') },
              })}
            />
          </FormField>

          <FormField error={errors.nic?.message}>
            <input
              type="text"
              placeholder={t('register.nicNumber')}
              className={INPUT_CLS}
              {...register('nic', {
                required: t('register.nicRequired'),
                pattern: { value: NIC_REGEX, message: t('register.nicInvalid') },
              })}
            />
          </FormField>

          {identity && (
            <label className="block text-xs text-muted">
              {tProfile(identity.type)}
              <input value={identity.identifier} readOnly className={`${INPUT_CLS} mt-1 text-muted`} />
            </label>
          )}

          <FormField error={errors.address?.city?.message ?? errors.address?.province?.message ?? errors.address?.streetAddress?.message}>
            <Controller
              name="address"
              control={control}
              rules={{ validate: validateAddress(t) }}
              render={({ field }) => (
                <AddressFields value={field.value} onChange={field.onChange} />
              )}
            />
          </FormField>

          <FormField error={errors.terms?.message}>
            <Controller
              name="terms"
              control={control}
              rules={{ validate: (v) => v || t('register.termsRequired') }}
              render={({ field }) => (
                <TermsCheckbox checked={field.value} onChange={() => field.onChange(!field.value)} />
              )}
            />
          </FormField>

          {errors.root && <p className="text-sm text-red-500">{errors.root.message}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-primary text-white py-4 rounded-2xl text-base font-semibold hover:bg-primary-dark disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? t('register.submitting') : t('register.submit')}
          </button>
        </form>
      </div>
    </div>
  );
}
