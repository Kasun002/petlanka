import { provinces, districts, cities } from '@petlanka/types';
import { useTranslation } from 'react-i18next';
import SelectInput from '../ui/SelectInput';

export interface AddressValue {
  province: string;
  district: string;
  city: string;
  streetAddress: string;
}

interface Props {
  value: AddressValue;
  onChange: (v: AddressValue) => void;
}

export default function AddressFields({ value, onChange }: Readonly<Props>) {
  const { t } = useTranslation('profile');
  const selectedProvince = provinces.find((p) => p.name_en === value.province);
  const filteredDistricts = selectedProvince
    ? districts.filter((d) => d.province_id === selectedProvince.id)
    : [];
  const selectedDistrict = filteredDistricts.find((d) => d.name_en === value.district);
  const filteredCities = selectedDistrict
    ? cities.filter((c) => c.district_id === selectedDistrict.id)
    : [];

  const set = (field: keyof AddressValue) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
    const updated = { ...value, [field]: e.target.value };
    if (field === 'province') { updated.district = ''; updated.city = ''; }
    if (field === 'district') { updated.city = ''; }
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      <SelectInput aria-label={t('province')} value={value.province} onChange={set('province')}>
        <option value="">{t('province')} *</option>
        {provinces.map((p) => <option key={p.id} value={p.name_en}>{p.name_en}</option>)}
      </SelectInput>

      <SelectInput aria-label={t('district')} value={value.district} onChange={set('district')} disabled={!value.province}>
        <option value="">{t('district')} *</option>
        {filteredDistricts.map((d) => <option key={d.id} value={d.name_en}>{d.name_en}</option>)}
      </SelectInput>

      <SelectInput aria-label={t('city')} value={value.city} onChange={set('city')} disabled={!value.district}>
        <option value="">{t('city')} *</option>
        {filteredCities.map((c) => <option key={c.id} value={c.name_en}>{c.name_en}</option>)}
      </SelectInput>

      <input
        type="text"
        value={value.streetAddress}
        onChange={set('streetAddress')}
        aria-label={t('streetAddress')}
        placeholder={`${t('streetAddress')} *`}
        className="w-full border-2 border-gray-200 rounded-xl px-3 py-3 text-sm focus:border-primary focus:outline-none"
      />
    </div>
  );
}
