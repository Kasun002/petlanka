import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import type { AppSettings } from '@petlanka/types';
import { saveSettings } from '../../services/api/settings';
import OrganisationFields from './OrganisationFields';
import DistrictFields from './DistrictFields';
import FeeFields from './FeeFields';

interface Props {
  settings: AppSettings;
  canEdit: boolean;
}

type Result = 'saved' | 'invalid' | 'forbidden' | 'generic' | null;

const failure = (error: unknown): Result => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 400) return 'invalid';
  return status === 403 ? 'forbidden' : 'generic';
};

export default function SettingsForm({ settings, canEdit }: Readonly<Props>) {
  const { t } = useTranslation('settings');
  const form = useForm<AppSettings>({ defaultValues: settings });
  const [result, setResult] = useState<Result>(null);
  const { isSubmitting, isDirty } = form.formState;

  const save = form.handleSubmit(async (values) => {
    setResult(null);
    try {
      form.reset(await saveSettings(values));
      setResult('saved');
    } catch (error) {
      setResult(failure(error));
    }
  });

  return (
    <form noValidate onSubmit={(e) => void save(e)} onChange={() => setResult(null)}>
      <fieldset disabled={!canEdit || isSubmitting} className="space-y-4 min-w-0">
        <OrganisationFields form={form} />
        <DistrictFields form={form} />
        <FeeFields form={form} />
      </fieldset>
      {result && (
        <p role={result === 'saved' ? 'status' : 'alert'} className={`mt-3 text-[13px] ${result === 'saved' ? 'text-[#1E8A5F]' : 'text-[#C0362C]'}`}>
          {t(`result.${result}`)}
        </p>
      )}
      {canEdit && (
        <div className="mt-4 flex flex-wrap justify-end gap-2.5">
          <button type="button" onClick={() => { form.reset(); setResult(null); }} disabled={!isDirty || isSubmitting} className="min-h-[46px] px-5 rounded-xl text-[13.5px] font-semibold text-[#6E6A5F] disabled:opacity-50">
            {t('cancel')}
          </button>
          <button type="submit" disabled={isSubmitting} className="min-h-[46px] px-6 rounded-xl bg-primary text-white text-[13.5px] font-semibold hover:opacity-90 disabled:opacity-60">
            {t(isSubmitting ? 'saving' : 'save')}
          </button>
        </div>
      )}
    </form>
  );
}
