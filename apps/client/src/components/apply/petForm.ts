import type { PetSex, PetSpecies, SubmitApplicationFields } from '@petlanka/types';

/** Step 1 values as the inputs hold them. */
export interface PetForm {
  species: PetSpecies;
  name: string;
  breed: string;
  colour: string;
  sex: PetSex | '';
  dob: string;
  microchip: string;
  sterilised: 'true' | 'false';
}

export const EMPTY_PET: PetForm = {
  species: 'Dog', name: '', breed: '', colour: '', sex: '', dob: '', microchip: '', sterilised: 'false',
};

const FIELDS = ['species', 'name', 'breed', 'colour', 'sex', 'dob', 'microchip', 'sterilised'] as const;

export type PetDetails = Pick<
  SubmitApplicationFields,
  'species' | 'name' | 'breed' | 'colour' | 'sex' | 'dob' | 'microchip' | 'sterilised'
>;

/**
 * The details step 2 may submit: what Continue accepted, and only while step 1 still holds exactly that.
 */
export const confirmedDetails = (confirmed: PetForm | null, current: Partial<PetForm>): PetDetails | null => {
  if (!confirmed || FIELDS.some((key) => current[key] !== confirmed[key])) return null;
  const { sex, sterilised, ...rest } = confirmed;
  return sex === '' ? null : { ...rest, sex, sterilised: sterilised === 'true' };
};
