import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { districts, type AppSettings } from '@petlanka/types';
import Card from '../ui/Card';

export default function DistrictFields({ form }: Readonly<{ form: UseFormReturn<AppSettings> }>) {
  const { t, i18n } = useTranslation('settings');
  const { register, formState: { errors } } = form;
  const language = i18n.resolvedLanguage;
  const error = errors.districts?.message;

  return (
    <Card className="p-5">
      <fieldset>
        <legend className="text-[14.5px] font-bold mb-1">{t('districts.title')}</legend>
        <p className="text-[12px] text-muted mb-3.5">{t('districts.hint')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {districts.map((d) => (
            <label key={d.id} className="flex items-center gap-2 min-w-0 text-[13px] font-semibold [overflow-wrap:anywhere]">
              <input
                type="checkbox"
                value={d.name_en}
                className="w-[18px] h-[18px] flex-shrink-0 accent-primary"
                {...register('districts', { validate: (value) => value.length > 0 || t('districts.required') })}
              />
              {(language === 'si' && d.name_si) || (language === 'ta' && d.name_ta) || d.name_en}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p role="alert" className="mt-2 text-xs text-[#C0362C]">{error}</p>}
    </Card>
  );
}
