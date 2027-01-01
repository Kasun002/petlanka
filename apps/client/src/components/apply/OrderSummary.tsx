import { useTranslation } from 'react-i18next';
import { licenceFee, type LicenceFees, type LicenceType } from '@petlanka/types';
import { savingPercent } from './savingPercent';
import type { PetDetails } from './petForm';

interface Props {
  fees: LicenceFees;
  pet: PetDetails;
  licenceType: LicenceType;
  isSubmitting: boolean;
  /** Upload percent; at 100 the server is still working. */
  progress: number;
  error: string | null;
  onSubmit: () => void;
}

const ROW = 'hidden lg:flex justify-between gap-3 py-2 border-b border-black/[0.06] text-[13px]';

export default function OrderSummary({ fees, pet, licenceType, isSubmitting, progress, error, onSubmit }: Readonly<Props>) {
  const { t } = useTranslation('apply');
  const amount = licenceFee(fees, licenceType, pet.sterilised).toLocaleString('en-US');
  const percent = savingPercent(fees, pet.sterilised);

  const uploading = progress > 0 && progress < 100;
  const busyLabel = uploading ? t('summary.uploading', { percent: progress }) : t('summary.submitting');

  return (
    <div className="lg:bg-white lg:rounded-2xl lg:border lg:border-black/5 lg:shadow-sm lg:p-[22px] lg:sticky lg:top-[88px]">
      <p className="hidden lg:block text-[13px] font-bold mb-3.5">{t('summary.title')}</p>
      <div className={ROW}>
        <span className="text-muted">{t('summary.pet')}</span>
        <span className="font-semibold text-right break-all">{pet.name} · {t(`species.${pet.species}`)}</span>
      </div>
      <div className={ROW}>
        <span className="text-muted">{t('licence.title')}</span>
        <span className="font-semibold">{t(`licence.${licenceType}`)}</span>
      </div>
      {licenceType === 'THREE_YEAR' && percent > 0 && (
        <div className={ROW}>
          <span className="text-muted">{t('summary.discount')}</span>
          <span className="font-semibold text-[#1E8A5F]">−{percent}%</span>
        </div>
      )}
      <div className="flex justify-between items-center gap-3 border-t-[1.5px] border-dashed border-black/15 lg:border-t-0 py-3.5 mb-1.5">
        <span className="text-[14px] text-[#6E6A5F]">
          <span className="lg:hidden">{t('summary.totalToday')}</span>
          <span className="hidden lg:inline">{t('summary.total')}</span>
        </span>
        <span className="text-[22px] font-bold whitespace-nowrap">{t('amount', { amount })}</span>
      </div>
      {error && <p role="alert" className="mb-3 text-[13px] text-[#C0362C]">{error}</p>}
      <button
        type="button"
        onClick={onSubmit}
        disabled={isSubmitting}
        className="w-full min-h-[52px] rounded-[14px] bg-primary text-white text-[15px] font-semibold hover:bg-primary-dark disabled:opacity-60 transition-colors"
      >
        {isSubmitting ? busyLabel : t('summary.pay')}
      </button>
    </div>
  );
}
