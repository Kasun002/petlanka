import { useTranslation } from 'react-i18next';
import { districts, type ApplicationStatus } from '@petlanka/types';
import SearchInput from '../ui/SearchInput';
import SelectInput from '../ui/SelectInput';

export interface AppFilters {
  search: string;
  status: ApplicationStatus | '';
  district: string;
}

interface Props {
  value: AppFilters;
  counts: Record<ApplicationStatus, number> | undefined;
  onChange: (f: AppFilters) => void;
}

const TABS = ['PENDING', 'INFO_REQUIRED', 'APPROVED', 'REJECTED', ''] as const;
const COUNTED: readonly string[] = ['PENDING', 'INFO_REQUIRED'];

export default function ApplicationFilters({ value, counts, onChange }: Readonly<Props>) {
  const { t } = useTranslation('applications');
  const set = (patch: Partial<AppFilters>) => onChange({ ...value, ...patch });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-black/[0.08]">
        {TABS.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={value.status === status}
            onClick={() => set({ status })}
            className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold ${value.status === status ? 'bg-primary text-white' : 'text-gray-600 hover:bg-surface'}`}
          >
            {t(`tabs.${status || 'ALL'}`)}
            {COUNTED.includes(status) && counts && ` (${counts[status as ApplicationStatus]})`}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="max-w-full [&_input]:max-w-full">
          <SearchInput
            value={value.search}
            onChange={(search) => set({ search })}
            placeholder={t('searchPlaceholder')}
            maxLength={100} // API limit
          />
        </div>
        <SelectInput
          aria-label={t('district')}
          value={value.district}
          onChange={(e) => set({ district: e.target.value })}
        >
          <option value="">{t('allDistricts')}</option>
          {districts.map((d) => <option key={d.id} value={d.name_en}>{d.name_en}</option>)}
        </SelectInput>
      </div>
    </div>
  );
}
