import type { UseFormRegister } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { RESPONSE_DEADLINE_DAYS } from '@petlanka/types';
import Card from '../ui/Card';
import type { RequestValues } from './RequestForm';

interface Props {
  documents: number;
  questions: number;
  petName: string;
  register: UseFormRegister<RequestValues>;
  children: React.ReactNode;
}

export default function RequestSidebar({ documents, questions, petName, register, children }: Readonly<Props>) {
  const { t } = useTranslation('applications');

  return (
    <div className="space-y-3.5 min-w-0">
      <Card className="p-5">
        <h3 className="text-[13px] font-bold mb-3">{t('request.preview')}</h3>
        <div className="rounded-xl border border-black/10 bg-surface p-3.5">
          <p className="text-[12px] font-bold text-[#5B3FA8] mb-2">
            {t('request.documentCount', { count: documents })} · {t('request.questionCount', { count: questions })}
          </p>
          <p className="text-[12px] text-[#6E6A5F]">{t('request.previewText', { pet: petName })}</p>
        </div>
      </Card>
      <Card className="p-5">
        <fieldset>
          <legend className="text-[13px] font-bold mb-2.5">{t('request.deadline')}</legend>
          <div className="flex gap-2">
            {RESPONSE_DEADLINE_DAYS.map((days) => (
              <label
                key={days}
                className="flex-1 cursor-pointer rounded-[10px] border-[1.5px] border-black/[0.12] px-1 py-2.5 text-center text-[12.5px] font-semibold text-[#6E6A5F] has-[:checked]:border-primary has-[:checked]:bg-[#E3F2ED] has-[:checked]:text-primary-dark focus-within:ring-2 focus-within:ring-primary"
              >
                <input type="radio" value={String(days)} className="sr-only" {...register('deadlineDays')} />
                {t('request.days', { count: days })}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="mt-2.5 text-[11.5px] text-muted">{t('request.deadlineHint')}</p>
      </Card>
      {children}
    </div>
  );
}
