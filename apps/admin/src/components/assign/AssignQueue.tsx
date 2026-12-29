import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminApplicationListItem, Reviewer } from '@petlanka/types';
import { useApplicationList } from '../../hooks/useApplications';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import LoadMessage from '../ui/LoadMessage';
import Pagination from '../ui/Pagination';
import AssignRow from './AssignRow';

const PER_PAGE = 10; // one page is selectable at a time, well under ASSIGN_BATCH_MAX

export type QueueStatus = 'PENDING' | 'INFO_REQUIRED';

interface Props {
  /** Whose applications to list; unassigned ones when omitted. */
  reviewer?: Reviewer;
  status: QueueStatus;
  onStatus: (status: QueueStatus) => void;
  onShowUnassigned: () => void;
  onAssign: (applications: AdminApplicationListItem[]) => void;
}

export default function AssignQueue({ reviewer, status, onStatus, onShowUnassigned, onAssign }: Readonly<Props>) {
  const { t } = useTranslation(['assign', 'applications']);
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState<string[]>([]);
  const result = useApplicationList({
    assignee: reviewer?.id ?? 'unassigned',
    status: reviewer ? status : undefined,
    page,
    limit: PER_PAGE,
  });
  const rows = result.status === 'ready' ? result.data.data : [];
  const selected = rows.filter((r) => checked.includes(r.id));

  return (
    <Card className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h2 className="text-[15px] font-bold">{reviewer ? t('assignedTitle', { name: reviewer.name }) : t('unassignedTitle')}</h2>
          {result.status === 'ready' && (
            <p className="text-[12px] text-muted mt-0.5">{t(reviewer ? 'assignedCount' : 'waiting', { count: result.data.total })}</p>
          )}
        </div>
        <button
          type="button"
          disabled={selected.length === 0}
          onClick={() => onAssign(selected)}
          className="min-h-[38px] px-3.5 rounded-[10px] bg-primary text-white text-[12.5px] font-semibold disabled:opacity-40"
        >
          {t('assignSelected')}
        </button>
      </div>
      {reviewer && (
        <div className="flex flex-wrap items-center gap-1.5 px-5 pb-2">
          {(['PENDING', 'INFO_REQUIRED'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => { onStatus(s); setPage(1); setChecked([]); }}
              className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold ${status === s ? 'bg-primary text-white' : 'text-gray-600 hover:bg-surface'}`}
            >
              {t(`applications:tabs.${s}`)}
            </button>
          ))}
          <button type="button" onClick={onShowUnassigned} className="ml-auto text-[12.5px] font-semibold text-primary hover:underline">
            {t('showUnassigned')}
          </button>
        </div>
      )}
      {result.status !== 'ready' && <LoadMessage status={result.status} error={t('applications:loadError')} />}
      {result.status === 'ready' && (
        <>
          {rows.length === 0 ? (
            <EmptyState message={t(reviewer ? 'emptyAssigned' : 'empty')} />
          ) : (
            <ul className="px-5 pb-4">
              {rows.map((app) => (
                <AssignRow
                  key={app.id}
                  application={app}
                  checked={checked.includes(app.id)}
                  onCheck={(on) => setChecked((ids) => (on ? [...ids, app.id] : ids.filter((id) => id !== app.id)))}
                  onAssign={() => onAssign([app])}
                />
              ))}
            </ul>
          )}
          <Pagination total={result.data.total} perPage={PER_PAGE} current={page} onChange={(p) => { setPage(p); setChecked([]); }} />
        </>
      )}
    </Card>
  );
}
