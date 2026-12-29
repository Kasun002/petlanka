import { useTranslation } from 'react-i18next';
import type { RoleName } from '@petlanka/types';

const STYLES: Record<RoleName, string> = {
  SUPER_ADMIN: 'bg-[#E3F2ED] text-primary-dark',
  ADMIN: 'bg-[#EAF2FB] text-[#2461C7]',
  MODERATOR: 'bg-[#FCF0DA] text-[#B4740C]',
};

export default function RoleChip({ role }: Readonly<{ role: RoleName }>) {
  const { t } = useTranslation('users');
  return (
    <span className={`inline-block text-[10.5px] font-bold uppercase px-2 py-0.5 rounded-[6px] ${STYLES[role]}`}>
      {t(`roles.${role}`)}
    </span>
  );
}
