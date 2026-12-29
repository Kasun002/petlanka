import { useTranslation } from 'react-i18next';
import type { AdminAccount } from '@petlanka/types';
import StatusBadge from '../ui/StatusBadge';
import LastActive from './LastActive';
import RoleChip from './RoleChip';

interface Props {
  rows: AdminAccount[];
  /** The signed-in account, which cannot deactivate itself. */
  selfId: string | undefined;
  busy: boolean;
  onEdit: (user: AdminAccount) => void;
  onToggle: (user: AdminAccount) => void;
}

const COLUMNS = ['name', 'email', 'role', 'district', 'status', 'lastActive'];
// Below xl (where the table does not fit) every row is a card, each value labelled by `data-label`.
const td = 'px-4 py-1 xl:py-3.5 max-xl:block max-xl:min-w-0';
const labelled = `${td} max-xl:before:block max-xl:before:text-[11px] max-xl:before:font-bold max-xl:before:text-muted max-xl:before:content-[attr(data-label)]`;
const wide = `${td} max-xl:col-span-2 [overflow-wrap:anywhere]`;

export default function UsersTable({ rows, selfId, busy, onEdit, onToggle }: Readonly<Props>) {
  const { t } = useTranslation('users');

  return (
    <div className="xl:overflow-x-auto">
      <table className="w-full border-collapse text-[13px] max-xl:block">
        <thead className="max-xl:sr-only">
          <tr className="text-[11.5px] font-bold uppercase text-muted border-b border-black/[0.06]">
            {COLUMNS.map((c) => <th key={c} className="px-4 py-3 text-left">{t(`table.${c}`)}</th>)}
            <th />
          </tr>
        </thead>
        <tbody className="max-xl:block">
          {rows.map((user) => (
            <tr key={user.id} className="border-b border-black/[0.04] last:border-0 hover:bg-surface/50 max-xl:grid max-xl:grid-cols-2 max-xl:py-3">
              <td className={`${wide} font-semibold text-gray-900`}>
                <span className="block xl:min-w-[140px] xl:max-w-[220px]">{user.firstName} {user.lastName}</span>
              </td>
              <td className={`${wide} text-gray-600`}>
                <span className="block xl:min-w-[150px] xl:max-w-[220px]">{user.email}</span>
              </td>
              <td className={labelled} data-label={t('table.role')}><RoleChip role={user.role} /></td>
              <td className={`${labelled} text-gray-600`} data-label={t('table.district')}>{user.district ?? '—'}</td>
              <td className={labelled} data-label={t('table.status')}><StatusBadge status={user.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td className={`${labelled} text-muted text-[12px]`} data-label={t('table.lastActive')}><LastActive at={user.lastActiveAt} /></td>
              <td className={`${td} max-xl:col-span-2`}>
                <div className="flex flex-wrap items-center gap-x-4 xl:flex-col xl:items-start xl:gap-1">
                  <button type="button" onClick={() => onEdit(user)} className="py-1 text-[12px] text-primary font-semibold hover:underline">
                    {t('actions.edit')}
                  </button>
                  {user.id !== selfId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onToggle(user)}
                      className={`py-1 text-[12px] text-left font-semibold hover:underline disabled:opacity-40 ${user.isActive ? 'text-[#C0362C]' : 'text-[#1E8A5F]'}`}
                    >
                      {t(user.isActive ? 'actions.deactivate' : 'actions.reactivate')}
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
