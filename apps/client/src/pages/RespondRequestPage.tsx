import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getApplication } from '../services/api/applications';
import { useLoad } from '../hooks/useLoad';
import LoadMessage from '../components/ui/LoadMessage';
import BackLink from '../components/applications/BackLink';
import RespondForm from '../components/applications/RespondForm';

export default function RespondRequestPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation('applications');
  const navigate = useNavigate();
  const result = useLoad(id, getApplication);
  const application = result.status === 'ready' ? result.data : null;
  const request = application?.infoRequests[0];

  if (application && application.status !== 'INFO_REQUIRED') {
    return <Navigate to={`/applications/${id}`} replace />;
  }

  return (
    <div className="px-5 pt-5 pb-6 md:max-w-[1080px] md:mx-auto md:px-10 md:pt-8 [overflow-wrap:anywhere]">
      <div className="page-header">
        <BackLink to={`/applications/${id}`}>{t('back')}</BackLink>
        <h1 className="mb-2 md:mb-5 text-[17px] font-bold font-display md:text-[24px]">
          <span className="md:hidden">{t('actionNeeded')}</span>
          {application && (
            <span className="hidden md:inline">{t('actionNeededTitle', { pet: application.pet.name })}</span>
          )}
        </h1>
      </div>
      {result.status !== 'ready' && <LoadMessage status={result.status} error={t('loadError')} />}
      {result.status === 'ready' && !application && (
        <p className="py-10 text-center text-[14px] text-muted">{t('notFound')}</p>
      )}
      {application && request && (
        <RespondForm
          application={application}
          request={request}
          onSent={() => navigate(`/applications/${id}`, { replace: true, state: { sent: true } })}
        />
      )}
    </div>
  );
}
