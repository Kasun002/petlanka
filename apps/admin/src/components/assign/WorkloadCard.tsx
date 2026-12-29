import { useTranslation } from 'react-i18next';
import type { Reviewer } from '@petlanka/types';
import type { Load } from '../../hooks/useLoad';
import { initials } from '../../utils/initials';
import Card from '../ui/Card';
import LoadMessage from '../ui/LoadMessage';

interface Props {
  reviewers: Load<Reviewer[]>;
  selectedId: string | undefined;
  onSelect: (reviewer: Reviewer) => void;
}

export default function WorkloadCard({ reviewers, selectedId, onSelect }: Readonly<Props>) {
  const { t } = useTranslation('assign');

  return (
    <Card className="p-5">
      <h2 className="text-[14px] font-bold">{t('workload.title')}</h2>
      <p className="text-[12px] text-muted mt-1 mb-3">{t('workload.hint')}</p>
      {reviewers.status !== 'ready' && <LoadMessage status={reviewers.status} error={t('workload.loadError')} />}
      {reviewers.status === 'ready' && (
        <ul>
          {reviewers.data.map((r) => (
            <li key={r.id} className="border-b border-black/[0.06] last:border-0">
              <button
                type="button"
                aria-pressed={r.id === selectedId}
                onClick={() => onSelect(r)}
                className={`w-full flex items-center gap-3 py-2.5 text-left rounded-lg hover:bg-surface ${r.id === selectedId ? 'bg-surface' : ''}`}
              >
                <span aria-hidden="true" className="w-9 h-9 rounded-[10px] bg-primary-dark text-white text-[12px] font-bold flex items-center justify-center flex-shrink-0">
                  {initials(r.name)}
                </span>
                <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                  <span className="block text-[13px] font-semibold">{r.name}</span>
                  <span className="block text-[11px] text-muted">{r.district ?? '—'}</span>
                </span>
                <span className="text-[12.5px] font-bold text-primary-dark">{t('active', { count: r.activeCount })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
