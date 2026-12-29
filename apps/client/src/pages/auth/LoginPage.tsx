import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { OtpIdentifierType, OtpVerifyRouteState } from '@petlanka/types';
import { SL_PHONE_REGEX } from '@petlanka/types';
import PhoneInput from '../../components/auth/PhoneInput';
import FormField from '../../components/ui/FormField';
import { requestOtp } from '../../services/api/auth';
import { isTooManyRequests } from '../../services/api/errors';

interface LoginForm {
  phone: string;
  email: string;
}

const INPUT_CLS = 'w-full border-2 border-gray-200 rounded-xl px-3 py-3 text-sm focus:border-primary focus:outline-none';

export default function LoginPage() {
  const navigate = useNavigate();
  const { t } = useTranslation('auth');
  // Guests who chose "Sign Up" verify an identifier first; new users then continue to /register.
  const isSignup = (useLocation().state as { signup?: boolean } | null)?.signup === true;
  const heading = isSignup ? 'signup' : 'login';
  const [identifierType, setIdentifierType] = useState<OtpIdentifierType>('phone');
  const [apiError, setApiError] = useState('');

  const { control, register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    defaultValues: { phone: '', email: '' },
  });

  const handleTypeChange = (tp: OtpIdentifierType) => {
    setIdentifierType(tp);
    setApiError('');
    reset({ phone: '', email: '' });
  };

  const onSubmit = handleSubmit(async (data) => {
    setApiError('');
    const identifier = identifierType === 'phone' ? data.phone : data.email;
    try {
      await requestOtp(identifierType === 'phone' ? { phone: identifier } : { email: identifier });
      navigate('/login/verify', { state: { identifier, type: identifierType } as OtpVerifyRouteState });
    } catch (error) {
      setApiError(t(isTooManyRequests(error) ? 'login.tooManyRequests' : 'login.failed'));
    }
  });

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-sm space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t(`${heading}.title`)}</h1>
          <p className="mt-1 text-sm text-gray-500">{t(`${heading}.subtitle`)}</p>
        </div>

        <div className="flex rounded-xl border-2 border-gray-200 overflow-hidden">
          {(['phone', 'email'] as OtpIdentifierType[]).map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => handleTypeChange(tp)}
              className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                identifierType === tp ? 'bg-primary text-white' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tp === 'phone' ? t('login.phoneTab') : t('login.emailTab')}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {identifierType === 'phone' ? (
            <FormField error={errors.phone?.message}>
              <Controller
                name="phone"
                control={control}
                rules={{
                  required: t('login.phoneRequired'),
                  validate: (v) => SL_PHONE_REGEX.test(v) || t('login.phoneInvalid'),
                }}
                render={({ field }) => (
                  <PhoneInput value={field.value} onChange={field.onChange} />
                )}
              />
            </FormField>
          ) : (
            <FormField error={errors.email?.message}>
              <input
                type="email"
                placeholder={t('login.emailPlaceholder')}
                className={INPUT_CLS}
                {...register('email', {
                  required: t('login.emailRequired'),
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: t('login.emailRequired') },
                })}
              />
            </FormField>
          )}

          {apiError && <p className="text-sm text-red-500">{apiError}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-primary text-white py-4 rounded-2xl text-base font-semibold hover:bg-primary-dark disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? t('login.sending') : t('login.sendCode')}
          </button>
        </form>
      </div>
    </div>
  );
}
