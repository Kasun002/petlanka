import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { REVIEW_LIMITS } from '@petlanka/types';
import Modal from '../ui/Modal';

interface Props {
  busy: boolean;
  onReject: (reason: string) => void;
  onClose: () => void;
}

export default function RejectModal({ busy, onReject, onClose }: Readonly<Props>) {
  const { t } = useTranslation('applications');
  const { register, handleSubmit, formState } = useForm<{ reason: string }>();

  return (
    <Modal title={t('reject.title')} onClose={onClose}>
      <form noValidate onSubmit={(e) => void handleSubmit(({ reason }) => onReject(reason.trim()))(e)}>
        <label className="block text-[12.5px] font-semibold">
          {t('reject.reason')}
          <textarea
            data-autofocus
            rows={4}
            maxLength={REVIEW_LIMITS.reason}
            aria-invalid={!!formState.errors.reason}
            className="mt-1.5 w-full rounded-xl border border-black/[0.14] px-3.5 py-2.5 text-[13px] font-normal focus:outline-none focus:border-primary"
            {...register('reason', { validate: (value) => !!value.trim() })}
          />
        </label>
        <p className="text-[11.5px] text-muted">{t('reject.hint')}</p>
        {formState.errors.reason && <p role="alert" className="text-[12px] text-[#C0362C]">{t('reject.required')}</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl text-[13px] font-semibold">
            {t('cancel')}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] px-4 rounded-xl bg-[#C0362C] text-white text-[13px] font-semibold disabled:opacity-50"
          >
            {t('reject.confirm')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
