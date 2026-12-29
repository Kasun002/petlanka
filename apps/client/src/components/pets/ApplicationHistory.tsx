import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import { getPetApplications } from '../../services/api/applications';
import { useLoad } from '../../hooks/useLoad';
import LoadMessage from '../ui/LoadMessage';
import ApplicationStatusBadge from '../ui/ApplicationStatusBadge';
import ActionNeededCard from '../applications/ActionNeededCard';

export default function ApplicationHistory({ petId }: Readonly<{ petId: string }>) {
  const { t, i18n } = useTranslation('pets');
  const result = useLoad(petId, getPetApplications);

  return (
    <>
    {result.status === 'ready' &&
      result.data
        .filter((app) => app.status === 'INFO_REQUIRED')
        .map((app) => <ActionNeededCard key={app.id} application={app} />)}
    <section className="bg-white rounded-2xl border border-black/5 shadow-sm p-4">
      <h2 className="font-bold text-[13.5px] mb-2">{t('applicationHistory')}</h2>
      {result.status !== 'ready' && <LoadMessage status={result.status} error={t('historyError')} />}
      {result.status === 'ready' && result.data.length === 0 && (
        <p className="text-[12.5px] text-muted">{t('noApplications')}</p>
      )}
      {result.status === 'ready' && (
        <ul>
          {result.data.map((app) => (
            <li key={app.id}>
              <Link to={`/applications/${app.id}`} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-semibold break-all">{app.number}</span>
                  <span className="block text-[11.5px] text-muted">{formatDate(app.submittedAt, i18n.resolvedLanguage)}</span>
                </span>
                <ApplicationStatusBadge status={app.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
    </>
  );
}
