import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import type { AdminApplication } from '@petlanka/types';
import { approveApplication, rejectApplication } from '../../services/api/applications';
import { actionErrorKey } from '../../services/api/errors';
import Card from '../ui/Card';
import ApproveModal from './ApproveModal';
import RejectModal from './RejectModal';

interface Props {
  application: AdminApplication;
  onDone: (application: AdminApplication) => void;
  onReload: () => void;
}

const button = 'flex items-center justify-center w-full min-h-[48px] rounded-xl px-3 text-center text-[14px] font-semibold disabled:opacity-50';

export default function DecisionCard({ application, onDone, onReload }: Readonly<Props>) {
  const { t, i18n } = useTranslation('applications');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<ReturnType<typeof actionErrorKey> | null>(null);
  const [confirming, setConfirming] = useState<'approve' | 'reject' | null>(null);
  const { id, status, decidedAt, decidedBy, rejectionReason } = application;
  const pending = status === 'PENDING';
  const open = pending || status === 'INFO_REQUIRED';

  const decide = async (action: () => Promise<AdminApplication>) => {
    setBusy(true);
    setErrorKey(null);
    try {
      onDone(await action());
    } catch (error) {
      setErrorKey(actionErrorKey(error));
    }
    setBusy(false);
    setConfirming(null);
  };

  return (
    <Card className="p-5 space-y-2.5">
      <h3 className="text-[14px] font-bold">{t('decision.title')}</h3>
      {pending && (
        <>
          <button type="button" disabled={busy} onClick={() => setConfirming('approve')} className={`${button} bg-primary text-white`}>
            {t('decision.approve')}
          </button>
          <Link to={`/applications/${id}/request-info`} className={`${button} bg-[#EFEAFB] text-[#5B3FA8]`}>
            {t('decision.requestInfo')}
          </Link>
        </>
      )}
      {open && (
        <button type="button" disabled={busy} onClick={() => setConfirming('reject')} className={`${button} bg-[#FBE9E7] text-[#C0362C]`}>
          {t('decision.reject')}
        </button>
      )}
      {!open && decidedAt && (
        <p className="text-[13px]">
          {decidedBy
            ? t(`decision.by.${status}`, { name: decidedBy.name, date: formatDate(decidedAt, i18n.resolvedLanguage) })
            : t('decision.closed', { date: formatDate(decidedAt, i18n.resolvedLanguage) })}
        </p>
      )}
      {rejectionReason && <p className="text-[13px] whitespace-pre-line text-[#C0362C]">{rejectionReason}</p>}
      {errorKey && (
        <p role="alert" className="text-[12.5px] text-[#C0362C]">
          {t(`errors.${errorKey}`)}{' '}
          <button type="button" onClick={() => { setErrorKey(null); onReload(); }} className="font-semibold underline">
            {t('reload')}
          </button>
        </p>
      )}
      {confirming === 'approve' && (
        <ApproveModal
          busy={busy}
          petName={application.pet.name}
          onClose={() => setConfirming(null)}
          onApprove={() => void decide(() => approveApplication(id))}
        />
      )}
      {confirming === 'reject' && (
        <RejectModal
          busy={busy}
          onClose={() => setConfirming(null)}
          onReject={(reason) => void decide(() => rejectApplication(id, { reason }))}
        />
      )}
    </Card>
  );
}
