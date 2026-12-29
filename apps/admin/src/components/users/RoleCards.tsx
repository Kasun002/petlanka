import { useTranslation } from 'react-i18next';
import { RoleName } from '@petlanka/types';
import Card from '../ui/Card';
import RoleChip from './RoleChip';

export default function RoleCards() {
  const { t } = useTranslation('users');
  return (
    <div className="grid gap-3.5 md:grid-cols-3">
      {Object.values(RoleName).map((role) => (
        <Card key={role} className="p-4">
          <RoleChip role={role} />
          <p className="mt-2 text-[12.5px] leading-normal text-gray-600">{t(`roleHelp.${role}`)}</p>
        </Card>
      ))}
    </div>
  );
}
