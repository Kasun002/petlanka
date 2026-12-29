import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminApplicationListItem, Reviewer } from '@petlanka/types';
import Modal from '../ui/Modal';
import SelectInput from '../ui/SelectInput';

interface Props {
  applications: AdminApplicationListItem[];
  reviewers: Reviewer[];
  busy: boolean;
  error: string;
  onConfirm: (assigneeId: string) => void;
  onClose: () => void;
}

export default function AssignModal({ applications, reviewers, busy, error, onConfirm, onClose }: Readonly<Props>) {
  const { t } = useTranslation('assign');
  const [selected, setSelected] = useState('');
  // Someone who already has every one of them: assigning to them would do nothing.
  const choices = reviewers.filter((r) => !applications.every((a) => a.assignee?.id === r.id));

  return (
    <Modal title={t('modal.title')} onClose={onClose}>
      <p className="text-[12.5px] text-muted mb-4">
        {applications.map((a) => `${a.number} ${a.applicantName ?? '—'}`).join(', ')}
      </p>
      <label className="block text-[12.5px] font-semibold [&>div]:block [&>div]:mt-1.5">
        {t('modal.selectReviewer')}
        <SelectInput className="h-10 w-full font-normal" value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">{t('modal.selectPlaceholder')}</option>
          {choices.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.district ?? '—'}) · {t('active', { count: r.activeCount })}
            </option>
          ))}
        </SelectInput>
      </label>
      {error && <p role="alert" className="mt-3 text-[12.5px] text-[#C0362C]">{error}</p>}
      <div className="flex gap-2.5 mt-5">
        <button
          type="button"
          onClick={() => onConfirm(selected)}
          disabled={!selected || busy}
          className="flex-1 min-h-10 rounded-xl bg-primary text-white text-[13px] font-semibold disabled:opacity-40 hover:opacity-90"
        >
          {t('modal.confirm')}
        </button>
        <button type="button" onClick={onClose} className="flex-1 min-h-10 rounded-xl bg-surface text-gray-700 text-[13px] font-semibold hover:bg-gray-100">
          {t('modal.cancel')}
        </button>
      </div>
    </Modal>
  );
}
