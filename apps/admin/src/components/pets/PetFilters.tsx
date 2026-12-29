import { useTranslation } from 'react-i18next';
import { districts, PET_SPECIES, PET_STATUSES, type PetSpecies, type PetStatus } from '@petlanka/types';
import SearchInput from '../ui/SearchInput';
import SelectInput from '../ui/SelectInput';

export interface PetFilterState {
  search: string;
  species: PetSpecies | '';
  status: PetStatus | '';
  district: string;
}

interface Props {
  value: PetFilterState;
  onChange: (f: PetFilterState) => void;
}

export default function PetFilters({ value, onChange }: Readonly<Props>) {
  const { t } = useTranslation(['pets', 'common']);
  const set = (patch: Partial<PetFilterState>) => onChange({ ...value, ...patch });

  return (
    <div className="flex flex-wrap items-center gap-2.5 px-5 py-3.5 border-b border-black/[0.06]">
      <SearchInput
        value={value.search}
        onChange={(search) => set({ search })}
        placeholder={t('filters.searchPlaceholder')}
        maxLength={100} // API limit
      />
      <SelectInput
        aria-label={t('table.district')}
        value={value.district}
        onChange={(e) => set({ district: e.target.value })}
      >
        <option value="">{t('filters.allDistricts')}</option>
        {districts.map((d) => <option key={d.id} value={d.name_en}>{d.name_en}</option>)}
      </SelectInput>
      <SelectInput
        aria-label={t('table.status')}
        value={value.status}
        onChange={(e) => set({ status: PET_STATUSES.find((s) => s === e.target.value) ?? '' })}
      >
        <option value="">{t('filters.allStatuses')}</option>
        {PET_STATUSES.map((s) => <option key={s} value={s}>{t(`common:status.${s}`)}</option>)}
      </SelectInput>
      <SelectInput
        aria-label={t('table.species')}
        value={value.species}
        onChange={(e) => set({ species: PET_SPECIES.find((s) => s === e.target.value) ?? '' })}
      >
        <option value="">{t('filters.allSpecies')}</option>
        {PET_SPECIES.map((s) => <option key={s} value={s}>{t(`species.${s}`)}</option>)}
      </SelectInput>
    </div>
  );
}
