import { useTranslation } from 'react-i18next';
import { districts, RoleName, type AdminAccountQuery } from '@petlanka/types';
import SearchInput from '../ui/SearchInput';
import SelectInput from '../ui/SelectInput';

export interface UserFilterValues {
  search: string;
  role: RoleName | '';
  district: string;
  status: NonNullable<AdminAccountQuery['status']> | '';
}

interface Props {
  value: UserFilterValues;
  onChange: (value: UserFilterValues) => void;
}

export default function UserFilters({ value, onChange }: Readonly<Props>) {
  const { t } = useTranslation(['users', 'common']);
  const set = (patch: Partial<UserFilterValues>) => onChange({ ...value, ...patch });

  return (
    <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5 border-b border-black/[0.06]">
      <div className="max-w-full [&_input]:max-w-full">
        <SearchInput
          value={value.search}
          onChange={(search) => set({ search })}
          placeholder={t('filters.searchPlaceholder')}
          maxLength={100} // API limit
        />
      </div>
      <SelectInput aria-label={t('table.role')} value={value.role} onChange={(e) => set({ role: e.target.value as RoleName | '' })}>
        <option value="">{t('filters.allRoles')}</option>
        {Object.values(RoleName).map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
      </SelectInput>
      <SelectInput aria-label={t('table.district')} value={value.district} onChange={(e) => set({ district: e.target.value })}>
        <option value="">{t('filters.allDistricts')}</option>
        {districts.map((d) => <option key={d.id} value={d.name_en}>{d.name_en}</option>)}
      </SelectInput>
      <SelectInput
        aria-label={t('table.status')}
        value={value.status}
        onChange={(e) => set({ status: e.target.value as UserFilterValues['status'] })}
      >
        <option value="">{t('filters.allStatuses')}</option>
        <option value="ACTIVE">{t('common:status.ACTIVE')}</option>
        <option value="INACTIVE">{t('common:status.INACTIVE')}</option>
      </SelectInput>
    </div>
  );
}
