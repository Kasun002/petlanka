import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getApplication } from '../services/api/applications';
import { useLoad } from '../hooks/useLoad';
import Card from '../components/ui/Card';
import LoadMessage from '../components/ui/LoadMessage';
import ApplicationStatusBadge from '../components/ui/ApplicationStatusBadge';
import BackLink from '../components/applications/BackLink';
import ActionNeededCard from '../components/applications/ActionNeededCard';
import ApplicationOverview from '../components/applications/ApplicationOverview';
import SubmittedItems from '../components/applications/SubmittedItems';

export default function ApplicationDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation('applications');
  const sent = (useLocation().state as { sent?: boolean } | null)?.sent;
  const result = useLoad(id, getApplication);
  const app = result.status === 'ready' ? result.data : null;

  return (
    <div className="px-5 pt-4 pb-6 md:max-w-[720px] md:mx-auto md:px-10 md:pt-8 [overflow-wrap:anywhere]">
      <div className="page-header">
        <BackLink to={app ? `/pets/${app.pet.id}` : '/pets'}>{t('back')}</BackLink>
        <h1 className="mb-2 md:mb-4 text-[17px] font-bold font-display md:text-[24px]">{t('detailTitle')}</h1>
      </div>
      {result.status !== 'ready' && <LoadMessage status={result.status} error={t('loadError')} />}
      {result.status === 'ready' && !app && (
        <p className="py-10 text-center text-[14px] text-muted">{t('notFound')}</p>
      )}
      {app && (
        <div className="space-y-3">
          {sent && <p role="status" className="rounded-xl bg-[#E5F5EC] p-3 text-[13px] text-[#1E8A5F]">{t('sent')}</p>}
          <Card className="p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[16px] font-bold">{app.pet.name}</p>
              <p className="text-[12px] text-muted">{app.number}</p>
            </div>
            <ApplicationStatusBadge status={app.status} />
          </Card>
          {app.status === 'INFO_REQUIRED' && <ActionNeededCard application={app} />}
          {app.status === 'REJECTED' && app.rejectionReason && (
            <section className="rounded-2xl bg-[#FBE9E7] p-4 text-[#C0362C]">
              <h2 className="mb-1 text-[13.5px] font-bold">{t('rejectionReason')}</h2>
              <p className="whitespace-pre-line text-[13px]">{app.rejectionReason}</p>
            </section>
          )}
          {app.status === 'APPROVED' && <p className="text-[13px] text-[#1E8A5F]">{t('approvedText')}</p>}
          {app.status === 'CLOSED' && <p className="text-[13px] text-[#6E6A5F]">{t('closedText')}</p>}
          <ApplicationOverview application={app} />
          <SubmittedItems application={app} />
        </div>
      )}
    </div>
  );
}
