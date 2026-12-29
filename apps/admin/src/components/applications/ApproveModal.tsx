import { useTranslation } from 'react-i18next';
import Modal from '../ui/Modal';

interface Props {
  busy: boolean;
  petName: string;
  onApprove: () => void;
  onClose: () => void;
}

export default function ApproveModal({ busy, petName, onApprove, onClose }: Readonly<Props>) {
  const { t } = useTranslation('applications');

  return (
    <Modal title={t('approve.title')} onClose={onClose}>
      <p className="text-[13px] [overflow-wrap:anywhere]">{t('approve.text', { pet: petName })}</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" data-autofocus onClick={onClose} className="h-10 px-4 rounded-xl text-[13px] font-semibold">
          {t('cancel')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onApprove}
          className="min-h-[40px] px-4 rounded-xl bg-primary text-white text-[13px] font-semibold disabled:opacity-50"
        >
          {t('approve.confirm')}
        </button>
      </div>
    </Modal>
  );
}
