import { isAxiosError } from 'axios';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { AdminAccount, CreatedAdminAccount, RoleName, UpdateAdminAccountBody } from '@petlanka/types';
import { createAccount, updateAccount } from '../services/api/adminUsers';
import { userErrorKey } from '../utils/userErrorKey';

export interface UserForm {
  firstName: string;
  lastName: string;
  email: string;
  role: RoleName | '' | undefined;
  district: string;
}

/** Only what differs; `district: null` clears it. */
const changes = (user: AdminAccount, v: UserForm): UpdateAdminAccountBody => ({
  ...(v.firstName.trim() !== user.firstName && { firstName: v.firstName.trim() }),
  ...(v.lastName.trim() !== user.lastName && { lastName: v.lastName.trim() }),
  ...(v.role && v.role !== user.role && { role: v.role }),
  ...(v.district !== (user.district ?? '') && { district: v.district || null }),
});

export function useSaveUser(
  user: AdminAccount | undefined,
  { handleSubmit, setError }: UseFormReturn<UserForm>,
  onSaved: (created?: CreatedAdminAccount) => void,
) {
  const { t } = useTranslation('users');

  return handleSubmit(async (v) => {
    try {
      if (user) {
        const body = changes(user, v);
        if (Object.keys(body).length > 0) await updateAccount(user.id, body);
        onSaved();
      } else {
        if (!v.role) return;
        onSaved(await createAccount({
          email: v.email.trim(),
          firstName: v.firstName.trim(),
          lastName: v.lastName.trim(),
          role: v.role,
          district: v.district || undefined,
        }));
      }
    } catch (error) {
      if (!user && isAxiosError(error) && error.response?.status === 409) {
        setError('email', { message: t('errors.emailUsed') });
      } else {
        setError('root', { message: t(`errors.${userErrorKey(error)}`) });
      }
    }
  });
}
