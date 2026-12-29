import { useTranslation } from 'react-i18next';
import type { AdminAccount } from '@petlanka/types';
import Modal from '../ui/Modal';

interface Props {
  user: AdminAccount;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function DeactivateModal({ user, busy, onConfirm, onClose }: Readonly<Props>) {
  const { t } = useTranslation('users');
  return (
    <Modal title={t('deactivate.title')} onClose={onClose}>
      <p className="text-[12.5px] text-muted">{t('deactivate.body', { name: `${user.firstName} ${user.lastName}` })}</p>
      <div className="flex gap-2.5 mt-5">
        <button type="button" disabled={busy} onClick={onConfirm} className="flex-1 min-h-10 rounded-xl bg-[#C0362C] text-white text-[13px] font-semibold disabled:opacity-40">
          {t('actions.deactivate')}
        </button>
        <button type="button" data-autofocus onClick={onClose} className="flex-1 min-h-10 rounded-xl bg-surface text-gray-700 text-[13px] font-semibold hover:bg-gray-100">
          {t('form.cancel')}
        </button>
      </div>
    </Modal>
  );
}
