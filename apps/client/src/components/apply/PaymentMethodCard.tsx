import { useTranslation } from 'react-i18next';
import { PAYMENT_METHODS, type PaymentMethod } from '@petlanka/types';

const ICONS: Record<PaymentMethod, string> = {
  CARD: 'M3 6h18v12H3zM3 10h18',
  MOBILE_WALLET: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4c0 .6-.4 1-1 1C11 20 4 13 4 5c0-.6.4-1 1-1z',
  BANK_TRANSFER: 'M5 20V10M12 20V4M19 20v-7M3 20h18',
};

interface Props {
  value: PaymentMethod;
  onChange: (value: PaymentMethod) => void;
}

/** A choice only: no card, wallet or account details are ever asked for. */
export default function PaymentMethodCard({ value, onChange }: Readonly<Props>) {
  const { t } = useTranslation('apply');

  return (
    <fieldset className="md:bg-white md:rounded-2xl md:border md:border-black/5 md:shadow-sm md:p-[22px]">
      <legend className="sr-only">{t('payment.title')}</legend>
      <p aria-hidden="true" className="text-[13px] font-bold mb-3">{t('payment.title')}</p>
      <div className="space-y-2.5">
        {PAYMENT_METHODS.map((method) => (
          <label key={method} className="block cursor-pointer">
            <input type="radio" name="paymentMethod" value={method} checked={value === method} onChange={() => onChange(method)} className="peer sr-only" />
            <span className="flex items-center gap-3 rounded-[14px] border border-black/[0.12] bg-white p-3.5 peer-checked:border-primary peer-checked:bg-[#E3F2ED] peer-focus-visible:ring-2 peer-focus-visible:ring-orange">
              <span className={`w-[34px] h-[34px] rounded-[9px] flex items-center justify-center flex-shrink-0 ${value === method ? 'bg-primary text-white' : 'bg-surface text-[#6E6A5F]'}`}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block">
                  <path d={ICONS[method]} />
                </svg>
              </span>
              <span className="flex-1 text-[14px] font-semibold">{t(`payment.${method}`)}</span>
              <span aria-hidden="true" className={`w-5 h-5 rounded-full flex-shrink-0 ${value === method ? 'border-[6px] border-primary' : 'border-[1.5px] border-black/20'}`} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
