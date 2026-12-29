import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Reviewer } from '@petlanka/types';
import { useAssign } from '../hooks/useAssign';
import type { QueueStatus } from '../components/assign/AssignQueue';
import AssignBoard from '../components/assign/AssignBoard';
import AssignModal from '../components/assign/AssignModal';

export default function AssignPage() {
  const { t } = useTranslation('assign');
  const [selected, setSelected] = useState<Reviewer>();
  // Held here so the tab survives the board being remounted after an assignment.
  const [status, setStatus] = useState<QueueStatus>('PENDING');
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const { targets, busy, error, notice, version, open, close, confirm } = useAssign();

  return (
    <div className="space-y-4">
      <p className="text-[12.5px] text-muted">{t('subtitle')}</p>
      {notice && <p role="alert" className="text-[13px] text-[#C0362C]">{notice}</p>}
      <AssignBoard
        key={version}
        selected={selected}
        status={status}
        onStatus={setStatus}
        onSelect={setSelected}
        onAssign={(applications, loaded) => {
          if (loaded.status !== 'ready') return;
          setReviewers(loaded.data);
          open(applications);
        }}
      />
      {targets && (
        <AssignModal
          applications={targets}
          reviewers={reviewers}
          busy={busy}
          error={error}
          onConfirm={(id) => void confirm(id)}
          onClose={close}
        />
      )}
    </div>
  );
}
