import { useTranslation } from 'react-i18next';
import { districts, type AdminOwnerQuery } from '@petlanka/types';
import SearchInput from '../ui/SearchInput';
import SelectInput from '../ui/SelectInput';

export interface OwnerFilterState {
  search: string;
  district: string;
  status: NonNullable<AdminOwnerQuery['status']> | '';
}

const STATUSES = ['ACTIVE', 'INACTIVE'] as const;

interface Props {
  value: OwnerFilterState;
  onChange: (f: OwnerFilterState) => void;
}

export default function OwnerFilters({ value, onChange }: Readonly<Props>) {
  const { t } = useTranslation(['owners', 'common']);
  const set = (patch: Partial<OwnerFilterState>) => onChange({ ...value, ...patch });

  return (
    <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5 border-b border-black/[0.06]">
      <SearchInput
        value={value.search}
        onChange={(search) => set({ search })}
        placeholder={t('filters.searchPlaceholder')}
        maxLength={100} // API limit
      />
      <SelectInput aria-label={t('table.district')} value={value.district} onChange={(e) => set({ district: e.target.value })}>
        <option value="">{t('filters.allDistricts')}</option>
        {districts.map((d) => <option key={d.id} value={d.name_en}>{d.name_en}</option>)}
      </SelectInput>
      <SelectInput
        aria-label={t('table.status')}
        value={value.status}
        onChange={(e) => set({ status: STATUSES.find((s) => s === e.target.value) ?? '' })}
      >
        <option value="">{t('filters.allStatuses')}</option>
        {STATUSES.map((s) => <option key={s} value={s}>{t(`common:status.${s}`)}</option>)}
      </SelectInput>
    </div>
  );
}
