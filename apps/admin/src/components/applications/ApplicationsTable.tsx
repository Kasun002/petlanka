import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import type { AdminApplicationListItem } from '@petlanka/types';
import ApplicationStatusBadge from './ApplicationStatusBadge';

const COLUMNS = ['reference', 'applicant', 'pet', 'type', 'district', 'submitted', 'status'];
const td = 'px-4 py-3.5';

export default function ApplicationsTable({ rows }: Readonly<{ rows: AdminApplicationListItem[] }>) {
  const { t, i18n } = useTranslation(['applications', 'pets']);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] border-collapse text-[13px]">
        <thead>
          <tr className="text-[11.5px] font-semibold text-muted border-b border-black/[0.06]">
            {COLUMNS.map((c) => <th key={c} className="px-4 py-3 font-semibold text-left">{t(`columns.${c}`)}</th>)}
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((app) => (
            <tr key={app.id} className="border-b border-black/[0.04] last:border-0 hover:bg-surface/50">
              <td className={`${td} text-muted`}>{app.number}</td>
              <td className={`${td} font-semibold max-w-[220px] [overflow-wrap:anywhere]`}>{app.applicantName ?? '—'}</td>
              <td className={`${td} max-w-[220px] [overflow-wrap:anywhere]`}>
                {app.pet.name} · {t(`pets:species.${app.pet.species}`)}
              </td>
              {/* every application is a new licence until renewals exist */}
              <td className={td}>{t('new')}</td>
              <td className={td}>{app.district}</td>
              <td className={td}>{formatDate(app.submittedAt, i18n.resolvedLanguage)}</td>
              <td className={td}><ApplicationStatusBadge status={app.status} /></td>
              <td className={td}>
                <Link to={`/applications/${app.id}`} className="text-primary font-semibold whitespace-nowrap hover:underline">
                  {t('open')} →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
