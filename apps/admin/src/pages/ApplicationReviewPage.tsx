import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import { useAdminApplication } from '../hooks/useApplications';
import LoadMessage from '../components/ui/LoadMessage';
import ApplicationStatusBadge from '../components/applications/ApplicationStatusBadge';
import ReviewHeader from '../components/applications/ReviewHeader';
import ApplicantCards from '../components/applications/ApplicantCards';
import DocumentList from '../components/applications/DocumentList';
import RequestHistory from '../components/applications/RequestHistory';
import LicenceFeeCard from '../components/applications/LicenceFeeCard';
import ReviewNotes from '../components/applications/ReviewNotes';
import DecisionCard from '../components/applications/DecisionCard';

export default function ApplicationReviewPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation('applications');
  const { result, replace, reload } = useAdminApplication(id);

  if (result.status !== 'ready') return <LoadMessage status={result.status} error={t('loadError')} />;
  const app = result.data;
  if (!app) return <p className="py-24 text-center text-muted text-[13px]">{t('notFound')}</p>;

  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <ReviewHeader
        backTo="/applications"
        backLabel={t('back')}
        title={t('heading', { number: app.number })}
        subtitle={t('subtitle', { date: formatDate(app.submittedAt, i18n.resolvedLanguage) })}
      >
        <ApplicationStatusBadge status={app.status} />
      </ReviewHeader>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-5 xl:items-start">
        <div className="space-y-4 min-w-0">
          <ApplicantCards application={app} />
          <DocumentList application={app} />
          <RequestHistory requests={app.infoRequests} />
        </div>
        <div className="space-y-4 min-w-0">
          <LicenceFeeCard application={app} />
          <ReviewNotes key={app.id} application={app} onSaved={replace} />
          <DecisionCard application={app} onDone={replace} onReload={reload} />
        </div>
      </div>
    </div>
  );
}
