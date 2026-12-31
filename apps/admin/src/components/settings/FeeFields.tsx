import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { SETTINGS_LIMITS, type AppSettings } from '@petlanka/types';
import Card from '../ui/Card';
import { INPUT } from './fields';

const ROWS = (['ONE_YEAR', 'THREE_YEAR'] as const).flatMap((type) =>
  (['unsterilised', 'sterilised'] as const).map((key) => ({ type, key })),
);

export default function FeeFields({ form }: Readonly<{ form: UseFormReturn<AppSettings> }>) {
  const { t } = useTranslation('settings');
  const { register, formState: { errors } } = form;
  const { minFee, maxFee } = SETTINGS_LIMITS;

  return (
    <Card className="p-5">
      <h3 className="text-[14.5px] font-bold mb-1">{t('fees.title')}</h3>
      <p className="text-[12px] text-muted mb-3">{t('fees.hint')}</p>
      <table className="w-full border-collapse text-[13px] [overflow-wrap:anywhere]">
        <thead>
          <tr className="text-[11.5px] text-muted border-b border-black/[0.08] text-left uppercase">
            <th className="py-2 pr-2 font-semibold uppercase">{t('fees.licence')}</th>
            <th className="py-2 pr-2 font-semibold uppercase">{t('fees.sterilised')}</th>
            <th className="py-2 font-semibold uppercase w-[40%] sm:w-[200px]">{t('fees.fee')}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ type, key }) => {
            const error = errors.fees?.[type]?.[key]?.message;
            return (
              <tr key={`${type}-${key}`} className="border-b border-black/[0.04] last:border-0">
                <td className="py-2.5 pr-2 font-semibold">{t(`fees.${type}`)}</td>
                <td className="py-2.5 pr-2 text-[#6E6A5F]">{t(key === 'sterilised' ? 'fees.yes' : 'fees.no')}</td>
                <td className="py-2.5">
                  <input
                    type="number"
                    inputMode="numeric"
                    aria-label={t(`fees.label.${key}`, { licence: t(`fees.${type}`) })}
                    aria-invalid={!!error}
                    className={INPUT}
                    {...register(`fees.${type}.${key}`, {
                      valueAsNumber: true,
                      validate: (value) =>
                        (Number.isInteger(value) && value >= minFee && value <= maxFee) ||
                        t('fees.invalid', { min: minFee, max: maxFee.toLocaleString('en-US') }),
                    })}
                  />
                  {error && <p className="mt-1 text-xs text-[#C0362C]">{error}</p>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
