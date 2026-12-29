import type { TFunction } from 'i18next';
import type { AddressValue } from './AddressFields';

/** React Hook Form rule: all four location fields are required. `t` is bound to the auth namespace. */
export const validateAddress = (t: TFunction<'auth'>) => (v: AddressValue) => {
  if (!v.province) return t('register.provinceRequired');
  if (!v.district) return t('register.districtRequired');
  if (!v.city) return t('register.cityRequired');
  if (!v.streetAddress.trim()) return t('register.streetRequired');
  return true;
};
