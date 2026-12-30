import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import type { AdminApplicationListItem } from '@petlanka/types';
import ApplicationStatusBadge from '../applications/ApplicationStatusBadge';
import EmptyState from '../ui/EmptyState';

const COLUMNS = ['applicant', 'pet', 'district', 'submitted', 'status'];
// Tighter below xl so Status and Review fit beside the sidebar and on tablets.
const td = 'px-2 xl:px-4 py-3.5 first:pl-5';
const wrap = `${td} max-w-[220px] [overflow-wrap:anywhere]`;

export default function ApplicationsTable({ applications }: Readonly<{ applications: AdminApplicationListItem[] }>) {
  const { t, i18n } = useTranslation(['dashboard', 'pets']);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-black/5">
      <div className="flex items-center justify-between gap-3 px-5 py-[18px] border-b border-black/[0.06]">
        <h2 className="text-[15px] font-bold">{t('recentApplications')}</h2>
        <Link to="/applications" className="text-[12.5px] text-primary font-semibold hover:underline">{t('viewAll')}</Link>
      </div>
      {applications.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-[13px]">
            <thead>
              <tr className="text-left text-[11.5px] font-semibold text-muted border-b border-black/[0.06]">
                {COLUMNS.map((c) => <th key={c} className="px-2 xl:px-4 py-3 first:pl-5 font-semibold">{t(`table.${c}`)}</th>)}
                <th />
              </tr>
            </thead>
            <tbody>
              {applications.map((app) => (
                <tr key={app.id} className="border-b border-black/[0.04] last:border-0 hover:bg-surface/50 transition-colors">
                  <td className={`${wrap} font-semibold text-gray-900`}><div className="min-w-[90px] xl:min-w-[140px]">{app.applicantName ?? '—'}</div></td>
                  <td className={`${wrap} text-gray-700`}><div className="min-w-[90px] xl:min-w-[140px]">{app.pet.name} ({t(`pets:species.${app.pet.species}`)})</div></td>
                  <td className={`${td} text-gray-600`}>{app.district}</td>
                  <td className={`${td} text-gray-500`}>{formatDate(app.submittedAt, i18n.resolvedLanguage)}</td>
                  <td className={td}><ApplicationStatusBadge status={app.status} /></td>
                  <td className={td}>
                    <Link to={`/applications/${app.id}`} className="text-[12.5px] text-primary font-semibold hover:underline">
                      {t('review')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
