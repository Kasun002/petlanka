import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { REVIEW_LIMITS, type InfoRequest, type LicenceApplication } from '@petlanka/types';
import { respondToRequest, type RequestFiles } from '../../services/api/applications';
import { respondErrorKey } from '../../services/api/errors';
import { dropDraft, readDraft, saveDraft } from '../../services/drafts';
import OfficerMessage from './OfficerMessage';
import RequestedDocuments from './RequestedDocuments';

interface Props {
  application: LicenceApplication;
  request: InfoRequest;
  onSent: () => void;
}

const DAY_MS = 86_400_000;

interface Draft {
  answers: string[];
  files: RequestFiles;
}

export default function RespondForm({ application, request, onSent }: Readonly<Props>) {
  const { t } = useTranslation('applications');
  const [draft] = useState(() => readDraft<Draft>(application.id, request.id));
  const { register, handleSubmit, formState, subscribe } = useForm<{ answers: string[] }>({
    defaultValues: { answers: draft?.answers ?? [] },
  });
  const [files, setFiles] = useState<RequestFiles>(draft?.files ?? {});
  const [errorKey, setErrorKey] = useState<ReturnType<typeof respondErrorKey> | null>(null);
  const [now] = useState(() => Date.now());
  const daysLeft = Math.max(0, Math.ceil((Date.parse(request.respondBy) - now) / DAY_MS));
  const missing = request.documents.some((code) => !files[code]);

  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ values }) =>
          saveDraft<Draft>(application.id, request.id, { answers: [...(values.answers ?? [])] }),
      }),
    [subscribe, application.id, request.id],
  );

  const pick = (code: keyof RequestFiles, file: File) => {
    const next = { ...files, [code]: file };
    setFiles(next);
    saveDraft<Draft>(application.id, request.id, { files: next });
  };

  const send = handleSubmit(async ({ answers }) => {
    if (missing) return;
    setErrorKey(null);
    try {
      const fields = { requestId: request.id, answers: request.questions.map((_, i) => answers[i]!.trim()) };
      await respondToRequest(application.id, fields, files);
      dropDraft(application.id);
      onSent();
    } catch (error) {
      setErrorKey(respondErrorKey(error));
    }
  });

  return (
    <form
      noValidate
      onSubmit={(e) => void send(e)}
      className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-x-5 lg:items-start"
    >
      <div className="space-y-3 lg:col-start-2 lg:row-start-1">
        <OfficerMessage request={request} />
        <dl className="rounded-2xl border border-black/5 bg-white p-4 text-[12.5px]">
          <div className="flex justify-between gap-3 py-1">
            <dt className="text-muted">{t('reference')}</dt>
            <dd className="min-w-0 font-semibold">{application.number}</dd>
          </div>
          <div className="flex justify-between gap-3 py-1">
            <dt className="text-muted">{t('respondWithin')}</dt>
            <dd className="min-w-0 font-semibold text-[#B4740C]">{t('days', { count: daysLeft })}</dd>
          </div>
        </dl>
      </div>

      <div className="space-y-5 lg:col-start-1 lg:row-start-1 lg:row-span-2">
        {request.documents.length > 0 && (
          <RequestedDocuments
            codes={request.documents}
            files={files}
            onPick={pick}
            showMissing={formState.isSubmitted}
          />
        )}
        {request.questions.length > 0 && (
          <section>
            <h2 className="mb-2.5 text-[14px] font-bold">{t('questions')}</h2>
            <div className="grid gap-3.5 md:grid-cols-2">
              {request.questions.map((question, i) => (
                <label key={i} className="block min-w-0 text-[12.5px] font-semibold">
                  {question}
                  <textarea
                    rows={2}
                    maxLength={REVIEW_LIMITS.answer}
                    aria-invalid={!!formState.errors.answers?.[i]}
                    className="mt-1.5 w-full rounded-xl border-2 border-gray-200 px-3 py-2.5 text-sm font-normal focus:border-primary focus:outline-none"
                    {...register(`answers.${i}`, { validate: (value) => !!value.trim() })}
                  />
                  {formState.errors.answers?.[i] && (
                    <span role="alert" className="block text-xs text-[#C0362C]">{t('answerRequired')}</span>
                  )}
                </label>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="lg:col-start-2 lg:row-start-2">
        {errorKey && <p role="alert" className="mb-2 text-[12.5px] text-[#C0362C]">{t(`errors.${errorKey}`)}</p>}
        <button
          type="submit"
          disabled={formState.isSubmitting}
          className="w-full min-h-[52px] rounded-[14px] bg-[#5B3FA8] px-4 text-[15px] font-semibold text-white disabled:opacity-50"
        >
          {t(formState.isSubmitting ? 'submitting' : 'submit')}
        </button>
      </div>
    </form>
  );
}
