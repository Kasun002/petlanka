import { useFieldArray, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { REVIEW_LIMITS } from '@petlanka/types';
import Card from '../ui/Card';
import type { RequestValues } from './RequestForm';

interface Props {
  control: Control<RequestValues>;
  register: UseFormRegister<RequestValues>;
  errors: FieldErrors<RequestValues>;
}

export default function QuestionFields({ control, register, errors }: Readonly<Props>) {
  const { t } = useTranslation('applications');
  const { fields, append, remove } = useFieldArray({ control, name: 'questions' });

  return (
    <Card className="p-5">
      <h3 className="text-[14px] font-bold">{t('request.questions')}</h3>
      <p className="text-[12px] text-muted mb-3">{t('request.questionsHint')}</p>
      <ul className="space-y-2.5">
        {fields.map((field, i) => (
          <li key={field.id}>
            <div className="flex items-center gap-2">
              <input
                aria-label={t('request.question', { number: i + 1 })}
                aria-invalid={!!errors.questions?.[i]}
                maxLength={REVIEW_LIMITS.question}
                className="min-w-0 flex-1 h-11 rounded-xl border border-black/[0.14] px-3 text-[13px] focus:outline-none focus:border-primary"
                {...register(`questions.${i}.text`, { validate: (value) => !!value.trim() })}
              />
              <button
                type="button"
                aria-label={t('request.removeQuestion', { number: i + 1 })}
                onClick={() => remove(i)}
                className="w-10 h-10 flex-shrink-0 rounded-lg text-muted hover:bg-surface"
              >
                ×
              </button>
            </div>
            {errors.questions?.[i] && <p role="alert" className="text-[12px] text-[#C0362C]">{t('request.emptyQuestion')}</p>}
          </li>
        ))}
      </ul>
      {fields.length < REVIEW_LIMITS.questions && (
        <button
          type="button"
          onClick={() => append({ text: '' })}
          className="mt-3 w-full min-h-[42px] rounded-xl border-[1.5px] border-dashed border-black/20 text-[13px] font-semibold text-[#6E6A5F]"
        >
          + {t('request.addQuestion')}
        </button>
      )}
    </Card>
  );
}
