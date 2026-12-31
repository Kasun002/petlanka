import { useTranslation } from 'react-i18next';
import { licenceFee, type LicenceFees, type LicenceType } from '@petlanka/types';
import { savingPercent } from './savingPercent';

interface Props {
  fees: LicenceFees;
  value: LicenceType;
  sterilised: boolean;
  onChange: (value: LicenceType) => void;
}

const TYPES: LicenceType[] = ['ONE_YEAR', 'THREE_YEAR'];

export default function LicenceTypeCard({ fees, value, sterilised, onChange }: Readonly<Props>) {
  const { t } = useTranslation('apply');
  const percent = savingPercent(fees, sterilised);

  return (
    <fieldset className="bg-white rounded-2xl border border-black/5 shadow-sm p-4 md:p-[22px]">
      <legend className="sr-only">{t('licence.title')}</legend>
      <p aria-hidden="true" className="text-[13px] font-bold mb-3.5">{t('licence.title')}</p>
      <div className="flex gap-2 md:gap-3">
        {TYPES.map((type) => (
          <label key={type} className="relative flex-1 cursor-pointer">
            <input type="radio" name="licenceType" value={type} checked={value === type} onChange={() => onChange(type)} className="peer sr-only" />
            <span className="block h-full rounded-xl border-2 border-black/[0.12] p-3 md:p-4 text-center peer-checked:border-primary peer-checked:bg-[#E3F2ED] peer-checked:text-primary-dark peer-focus-visible:ring-2 peer-focus-visible:ring-orange">
              <span className="block text-[12px] md:text-[12.5px] opacity-60 mb-1">{t(`licence.${type}`)}</span>
              <span className="block text-[14px] md:text-[17px] font-bold">{t('amount', { amount: licenceFee(fees, type, sterilised).toLocaleString('en-US') })}</span>
            </span>
            {type === 'THREE_YEAR' && percent > 0 && (
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-orange px-2 py-0.5 text-[9px] font-bold text-white uppercase">
                {t('licence.save', { percent })}
              </span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
