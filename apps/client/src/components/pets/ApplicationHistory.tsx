import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import applicationsData from '../../data/applications.json';
import type { Application } from '../../types/application';
import { formatDate } from '@petlanka/i18n';

// MOCK until the application flow exists; real pet ids match nothing here, so it stays hidden.
const applications = applicationsData as Application[];

const APP_STATUS_COLOR: Record<string, { bg: string; color: string }> = {
  APPROVED:      { bg: '#E5F5EC', color: '#1E8A5F' },
  PENDING:       { bg: '#FCF0DA', color: '#B4740C' },
  INFO_REQUIRED: { bg: '#FCF0DA', color: '#B4740C' },
  REJECTED:      { bg: '#FBE9E7', color: '#C0362C' },
};

export default function ApplicationHistory({ petId }: Readonly<{ petId: string }>) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation('pets');
  const petApps = applications.filter((a) => a.petId === petId);
  if (petApps.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-black/5 shadow-sm p-4">
      <p className="font-bold text-[13.5px] mb-3">{t('applicationHistory')}</p>
      <div className="space-y-2.5">
        {petApps.map((app) => {
          const s = APP_STATUS_COLOR[app.status] ?? { bg: '#F3F4F6', color: '#6B7280' };
          return (
            <button
              key={app.id}
              onClick={() => navigate(`/applications/${app.id}`)}
              className="w-full flex items-center justify-between py-2 hover:opacity-70 transition-opacity"
            >
              <span className="text-[12.5px] text-muted">{formatDate(app.submittedAt, i18n.resolvedLanguage)}</span>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-[6px]" style={{ background: s.bg, color: s.color }}>
                {app.status.replace('_', ' ')}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
