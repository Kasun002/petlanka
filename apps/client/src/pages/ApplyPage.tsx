import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { licenceFee } from '@petlanka/types';
import { useClientProfile } from '../hooks/useClientProfile';
import { useSettings } from '../hooks/useSettings';
import LoadMessage from '../components/ui/LoadMessage';
import DistrictClosed from '../components/apply/DistrictClosed';
import ApplyHeader from '../components/apply/ApplyHeader';
import PetDetailsStep from '../components/apply/PetDetailsStep';
import PaymentStep from '../components/apply/PaymentStep';
import SuccessView from '../components/apply/SuccessView';
import LeaveStep2 from '../components/apply/LeaveStep2';
import { confirmedDetails, EMPTY_PET, type PetForm } from '../components/apply/petForm';
import { useApplication } from '../hooks/useApplication';

export default function ApplyPage() {
  const { t } = useTranslation('apply');
  const navigate = useNavigate();
  // Step 2 is a history entry, so browser Back returns to step 1 with everything kept.
  const [params] = useSearchParams();
  const atStep2 = params.has('step');
  // Owned here so that step 1's values outlive it, however it is left.
  const form = useForm<PetForm>({ defaultValues: EMPTY_PET });
  const values = useWatch({ control: form.control });
  const [confirmed, setConfirmed] = useState<PetForm | null>(null);
  const { choices, change, submit, isSubmitting, progress, errorKey, application } = useApplication();
  const pet = confirmedDetails(confirmed, values);
  const [version, setVersion] = useState(0);
  const settings = useSettings(true, version);
  const fees = settings.status === 'ready' ? settings.data.fees : null;
  const district = useClientProfile()?.profile?.district;
  const reloadSettings = () => setVersion((v) => v + 1);

  const pay = async () => {
    if (!pet || !fees) return;
    const failed = await submit(pet, licenceFee(fees, choices.licenceType, pet.sterilised));
    // Show the new fee, or that the district has closed, before another try.
    if (failed === 'feeChanged' || failed === 'closedDistrict') reloadSettings();
  };

  if (application) return <SuccessView application={application} />;
  // Continue has to run again before step 2 shows.
  if (atStep2 && !pet) return <LeaveStep2 />;
  if (settings.status === 'ready' && district && !settings.data.districts.includes(district)) {
    return <DistrictClosed district={district} />;
  }

  return (
    <div className="px-5 pt-[18px] pb-6 md:max-w-[1080px] md:mx-auto md:px-10 md:pt-7">
      {atStep2 && pet ? (
        <>
          <ApplyHeader step={2} onBack={() => !isSubmitting && navigate(-1)} />
          {fees ? (
            <PaymentStep
              fees={fees}
              pet={pet}
              choices={choices}
              onChange={change}
              isSubmitting={isSubmitting}
              progress={progress}
              error={errorKey && t(`errors.${errorKey}`)}
              onSubmit={() => void pay()}
            />
          ) : (
            <div className="text-center">
              <LoadMessage status={settings.status === 'error' ? 'error' : 'loading'} error={t('fees.loadError')} />
              {settings.status === 'error' && (
                <button type="button" onClick={reloadSettings} className="font-semibold text-primary text-[13px] hover:underline">
                  {t('fees.retry')}
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <ApplyHeader step={1} onBack={() => navigate(-1)} />
          <PetDetailsStep
            form={form}
            sterilisedDiscount={!!fees && fees.ONE_YEAR.sterilised < fees.ONE_YEAR.unsterilised}
            photo={choices.photo}
            onPhoto={(photo) => change({ photo })}
            onNext={(next) => {
              setConfirmed(next);
              navigate('?step=2', { state: { fromContinue: true } });
            }}
          />
        </>
      )}
    </div>
  );
}
