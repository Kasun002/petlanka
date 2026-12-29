import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAdminApplication } from '../hooks/useApplications';
import LoadMessage from '../components/ui/LoadMessage';
import ReviewHeader from '../components/applications/ReviewHeader';
import RequestForm from '../components/applications/RequestForm';

export default function RequestInfoPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation('applications');
  const navigate = useNavigate();
  const { result, reload } = useAdminApplication(id);

  if (result.status !== 'ready') return <LoadMessage status={result.status} error={t('loadError')} />;
  const app = result.data;
  if (!app) return <p className="py-24 text-center text-muted text-[13px]">{t('notFound')}</p>;
  if (app.status !== 'PENDING') return <Navigate to={`/applications/${id}`} replace />;

  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <ReviewHeader
        backTo={`/applications/${id}`}
        backLabel={t('back')}
        title={t('request.title')}
        subtitle={[t('heading', { number: app.number }), app.pet.name, app.applicant.fullName].filter(Boolean).join(' · ')}
      >
        <span className="rounded-lg bg-[#EFEAFB] px-3 py-1 text-[11.5px] font-bold uppercase text-[#5B3FA8]">
          {t('request.drafting')}
        </span>
      </ReviewHeader>
      <RequestForm application={app} onReload={reload} onSent={() => navigate(`/applications/${id}`, { replace: true })} />
    </div>
  );
}
