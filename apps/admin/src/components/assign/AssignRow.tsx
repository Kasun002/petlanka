import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import type { AdminApplicationListItem } from '@petlanka/types';

interface Props {
  application: AdminApplicationListItem;
  checked: boolean;
  onCheck: (checked: boolean) => void;
  onAssign: () => void;
}

export default function AssignRow({ application: app, checked, onCheck, onAssign }: Readonly<Props>) {
  const { t, i18n } = useTranslation(['assign', 'pets', 'applications']);

  return (
    <li className="flex flex-wrap items-center gap-3.5 py-3 border-b border-black/[0.06] last:border-0">
      <input
        type="checkbox"
        className="w-5 h-5 accent-primary flex-shrink-0"
        checked={checked}
        onChange={(e) => onCheck(e.target.checked)}
        aria-label={t('select', { number: app.number })}
      />
      <div className="flex-1 min-w-0 basis-[200px] [overflow-wrap:anywhere]">
        <p className="text-[13.5px] font-semibold">
          {app.applicantName ?? '—'} — {app.pet.name} ({t(`pets:species.${app.pet.species}`)})
        </p>
        {/* every application is a new licence until renewals exist */}
        <p className="text-[11.5px] text-muted mt-0.5">
          {t('applications:new')} · {app.district} · {t('submitted', { date: formatDate(app.submittedAt, i18n.resolvedLanguage, false) })}
        </p>
      </div>
      <button
        type="button"
        onClick={onAssign}
        aria-label={t(app.assignee ? 'reassignLabel' : 'assignLabel', { number: app.number, name: app.assignee?.name })}
        className="w-full sm:w-[172px] min-h-[38px] rounded-[10px] border-[1.5px] border-black/[0.16] px-3 py-1 text-left text-[12.5px] font-semibold text-gray-600 [overflow-wrap:anywhere] hover:border-primary"
      >
        {app.assignee?.name ?? t('assignTo')}
      </button>
    </li>
  );
}
