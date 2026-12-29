import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { REVIEW_LIMITS, type AdminApplication } from '@petlanka/types';
import { saveReviewNotes } from '../../services/api/applications';
import { actionErrorKey } from '../../services/api/errors';
import Card from '../ui/Card';

interface Props {
  application: AdminApplication;
  onSaved: (application: AdminApplication) => void;
}

export default function ReviewNotes({ application, onSaved }: Readonly<Props>) {
  const { t } = useTranslation('applications');
  const { register, handleSubmit, formState } = useForm({
    defaultValues: { notes: application.reviewNotes ?? '' },
  });
  const [outcome, setOutcome] = useState<'saved' | ReturnType<typeof actionErrorKey> | null>(null);

  const save = handleSubmit(async ({ notes }) => {
    setOutcome(null);
    try {
      onSaved(await saveReviewNotes(application.id, { notes: notes.trim() }));
      setOutcome('saved');
    } catch (error) {
      setOutcome(actionErrorKey(error));
    }
  });

  return (
    <Card className="p-5">
      <form onSubmit={(e) => void save(e)}>
        <h3 className="text-[14px] font-bold mb-2.5">{t('notes.title')}</h3>
        <textarea
          aria-label={t('notes.title')}
          placeholder={t('notes.placeholder')}
          maxLength={REVIEW_LIMITS.notes}
          rows={4}
          className="w-full rounded-xl border border-black/[0.14] bg-surface px-3.5 py-2.5 text-[13px] focus:outline-none focus:border-primary"
          {...register('notes')}
        />
        <p className="text-[11.5px] text-muted mb-2">{t('notes.internal')}</p>
        <button
          type="submit"
          disabled={formState.isSubmitting}
          className="w-full min-h-[40px] rounded-xl bg-surface text-[13px] font-semibold disabled:opacity-50"
        >
          {t('notes.save')}
        </button>
        {outcome === 'saved' && <p role="status" className="mt-2 text-[12.5px] text-[#1E8A5F]">{t('notes.saved')}</p>}
        {outcome && outcome !== 'saved' && <p role="alert" className="mt-2 text-[12.5px] text-[#C0362C]">{t(`errors.${outcome}`)}</p>}
      </form>
    </Card>
  );
}
