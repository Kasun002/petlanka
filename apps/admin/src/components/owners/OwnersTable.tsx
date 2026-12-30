import { useTranslation } from 'react-i18next';
import type { AdminOwner } from '@petlanka/types';
import StatusBadge from '../ui/StatusBadge';

const COLUMNS = ['name', 'nic', 'phone', 'district', 'petCount', 'status'];
const td = 'px-4 py-3.5';

export default function OwnersTable({ rows }: Readonly<{ rows: AdminOwner[] }>) {
  const { t } = useTranslation('owners');

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-[13px]">
        <thead>
          <tr className="text-[11.5px] font-semibold text-muted border-b border-black/[0.06]">
            {COLUMNS.map((c) => <th key={c} className="px-4 py-3 font-semibold text-left">{t(`table.${c}`)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((owner) => (
            <tr key={owner.id} className="border-b border-black/[0.04] last:border-0 hover:bg-surface/50 transition-colors">
              <td className={`${td} max-w-[260px] [overflow-wrap:anywhere]`}>
                {/* the width keeps a long name from collapsing the column to a few letters */}
                <div className="min-w-[180px]">
                  <p className="font-semibold text-gray-900">{owner.fullName ?? '—'}</p>
                  {owner.email && <p className="text-[12px] text-muted">{owner.email}</p>}
                </div>
              </td>
              <td className={`${td} text-gray-600 font-mono text-[12px]`}>{owner.nic ?? '—'}</td>
              <td className={`${td} text-gray-600 whitespace-nowrap`}>{owner.phone ?? '—'}</td>
              <td className={`${td} text-gray-600`}>{owner.district ?? '—'}</td>
              <td className={`${td} font-semibold text-gray-700`}>{owner.petCount}</td>
              <td className={td}><StatusBadge status={owner.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
