import { useState } from 'react';
import type { LicenceApplication, LicenceType, PaymentMethod } from '@petlanka/types';
import { submitApplication } from '../services/api/applications';
import { submitErrorKey, type SubmitErrorKey } from '../services/api/errors';
import type { PetDetails } from '../components/apply/petForm';

/** Step 2 choices; the photo is picked in step 1. */
export interface Choices {
  licenceType: LicenceType;
  paymentMethod: PaymentMethod;
  vaccination: File | null;
  photo: File | null;
}

/** What the filled form has chosen, and its one submission. */
export function useApplication() {
  const [choices, setChoices] = useState<Choices>({
    licenceType: 'THREE_YEAR', paymentMethod: 'CARD', vaccination: null, photo: null,
  });
  // One id per filled form, so a retry cannot create a second application.
  const [submissionId] = useState(() => crypto.randomUUID());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorKey, setErrorKey] = useState<SubmitErrorKey | null>(null);
  const [application, setApplication] = useState<LicenceApplication | null>(null);

  const change = (update: Partial<Choices>) => setChoices((current) => ({ ...current, ...update }));

  const submit = async (pet: PetDetails) => {
    const { vaccination, photo, licenceType, paymentMethod } = choices;
    if (!vaccination) return;
    setIsSubmitting(true);
    setErrorKey(null);
    setProgress(0);
    try {
      const fields = { ...pet, submissionId, licenceType, paymentMethod };
      setApplication(await submitApplication(fields, { vaccination, photo }, setProgress));
    } catch (error) {
      setErrorKey(submitErrorKey(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return { choices, change, submit, isSubmitting, progress, errorKey, application };
}
