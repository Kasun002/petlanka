import { useTranslation } from 'react-i18next';
import type { CreatedAdminAccount } from '@petlanka/types';
import Modal from '../ui/Modal';

/** The only place the initial password is shown. It lives in component state and is gone on close. */
export default function PasswordModal({ created, onClose }: Readonly<{ created: CreatedAdminAccount; onClose: () => void }>) {
  const { t } = useTranslation('users');
  return (
    <Modal title={t('password.title')} onClose={onClose} dismissable={false}>
      <p className="text-[12.5px] text-muted">{t('password.body', { email: created.user.email })}</p>
      <code className="mt-3 block select-all rounded-[9px] bg-surface px-3 py-3 text-[15px] font-bold break-all">
        {created.initialPassword}
      </code>
      <button type="button" onClick={onClose} className="mt-5 w-full min-h-10 rounded-xl bg-primary text-white text-[13px] font-semibold hover:opacity-90">
        {t('password.done')}
      </button>
    </Modal>
  );
}
