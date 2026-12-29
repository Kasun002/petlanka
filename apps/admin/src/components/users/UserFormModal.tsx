import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { AdminAccount, CreatedAdminAccount } from '@petlanka/types';
import Modal from '../ui/Modal';
import { useSaveUser, type UserForm } from '../../hooks/useSaveUser';
import UserFields from './UserFields';

interface Props {
  /** Omit to add a new account. */
  user?: AdminAccount;
  isSelf: boolean;
  onSaved: (created?: CreatedAdminAccount) => void;
  onClose: () => void;
}

export default function UserFormModal({ user, isSelf, onSaved, onClose }: Readonly<Props>) {
  const { t } = useTranslation('users');
  const form = useForm<UserForm>({
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      email: user?.email ?? '',
      role: user?.role,
      district: user?.district ?? '',
    },
  });
  const submit = useSaveUser(user, form, onSaved);
  const { errors, isSubmitting } = form.formState;

  return (
    <Modal title={t(user ? 'form.editTitle' : 'form.addTitle')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <UserFields form={form} isEdit={!!user} isSelf={isSelf} />
        {errors.root && <p role="alert" className="text-[12.5px] text-[#C0362C]">{errors.root.message}</p>}
        <div className="flex gap-2.5 pt-1">
          <button type="submit" disabled={isSubmitting} className="flex-1 min-h-10 rounded-xl bg-primary text-white text-[13px] font-semibold hover:opacity-90 disabled:opacity-40">
            {t('form.save')}
          </button>
          <button type="button" onClick={onClose} className="flex-1 min-h-10 rounded-xl bg-surface text-gray-700 text-[13px] font-semibold hover:bg-gray-100">
            {t('form.cancel')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
