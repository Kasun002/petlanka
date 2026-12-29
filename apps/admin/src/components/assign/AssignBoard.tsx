import { useTranslation } from 'react-i18next';
import type { AdminApplicationListItem, Reviewer } from '@petlanka/types';
import { useLoad, type Load } from '../../hooks/useLoad';
import { getReviewers } from '../../services/api/assignments';
import Card from '../ui/Card';
import AssignQueue, { type QueueStatus } from './AssignQueue';
import WorkloadCard from './WorkloadCard';

interface Props {
  selected: Reviewer | undefined;
  status: QueueStatus;
  onStatus: (status: QueueStatus) => void;
  onSelect: (reviewer: Reviewer | undefined) => void;
  onAssign: (applications: AdminApplicationListItem[], reviewers: Load<Reviewer[]>) => void;
}

const loadReviewers = () => getReviewers();

/** Remounted with a new `key` to read everything again. */
export default function AssignBoard({ selected, status, onStatus, onSelect, onAssign }: Readonly<Props>) {
  const { t } = useTranslation('assign');
  const reviewers = useLoad('reviewers', loadReviewers);

  return (
    <div className="grid gap-5 items-start xl:grid-cols-[minmax(0,1fr)_340px]">
      <AssignQueue
        key={selected?.id ?? 'unassigned'}
        reviewer={selected}
        status={status}
        onStatus={onStatus}
        onShowUnassigned={() => onSelect(undefined)}
        onAssign={(applications) => onAssign(applications, reviewers)}
      />
      <div className="space-y-3.5 min-w-0">
        <WorkloadCard reviewers={reviewers} selectedId={selected?.id} onSelect={onSelect} />
        <Card className="p-4">
          <p className="text-[11.5px] font-bold text-[#2461C7] uppercase">{t('tip.title')}</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-gray-600">{t('tip.body')}</p>
        </Card>
      </div>
    </div>
  );
}
