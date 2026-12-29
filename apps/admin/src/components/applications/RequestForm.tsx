import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  REQUEST_DOCUMENT_CODES,
  RESPONSE_DEADLINE_DAYS,
  REVIEW_LIMITS,
  type AdminApplication,
  type RequestDocumentCode,
} from '@petlanka/types';
import { requestInfo } from '../../services/api/applications';
import { actionErrorKey } from '../../services/api/errors';
import { dropDraft, readDraft, saveDraft } from '../../services/drafts';
import Card from '../ui/Card';
import QuestionFields from './QuestionFields';
import RequestSidebar from './RequestSidebar';

export interface RequestValues {
  documents: RequestDocumentCode[];
  questions: { text: string }[];
  message: string;
  deadlineDays: string;
}

interface Props {
  application: AdminApplication;
  onSent: () => void;
  onReload: () => void;
}

export default function RequestForm({ application, onSent, onReload }: Readonly<Props>) {
  const { t } = useTranslation('applications');
  // A draft is for the application as it stood: another request since then throws it away.
  const version = application.infoRequests[0]?.id ?? '';
  const { register, control, handleSubmit, formState, subscribe } = useForm<RequestValues>({
    defaultValues: readDraft<RequestValues>(application.id, version) ?? {
      documents: [],
      questions: [],
      message: t('request.defaultMessage', {
        name: application.applicant.fullName ?? '',
        pet: application.pet.name,
      }).slice(0, REVIEW_LIMITS.message),
      deadlineDays: '7',
    },
  });
  const [documents = [], questions = []] = useWatch({ control, name: ['documents', 'questions'] });
  const [errorKey, setErrorKey] = useState<ReturnType<typeof actionErrorKey> | 'nothing' | null>(null);

  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ values }) => saveDraft<RequestValues>(application.id, version, structuredClone(values)),
      }),
    [subscribe, application.id, version],
  );

  // "Tick a document or add a question" goes as soon as there is one.
  const shownError = errorKey === 'nothing' && documents.length + questions.length > 0 ? null : errorKey;

  const send = handleSubmit(async (values) => {
    setErrorKey(null);
    if (values.documents.length + values.questions.length === 0) return setErrorKey('nothing');
    try {
      await requestInfo(application.id, {
        documents: values.documents,
        questions: values.questions.map((q) => q.text.trim()),
        message: values.message.trim(),
        deadlineDays: RESPONSE_DEADLINE_DAYS.find((d) => String(d) === values.deadlineDays) ?? 7,
      });
      dropDraft(application.id);
      onSent();
    } catch (error) {
      setErrorKey(actionErrorKey(error));
    }
  });

  return (
    <form noValidate onSubmit={(e) => void send(e)} className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-5 xl:items-start">
      <div className="space-y-4 min-w-0">
        <Card className="p-5">
          <fieldset>
            <legend className="text-[14px] font-bold">{t('request.documents')}</legend>
            <p className="text-[12px] text-muted mb-2">{t('request.documentsHint')}</p>
            {REQUEST_DOCUMENT_CODES.map((code) => (
              <label key={code} className="flex items-start gap-3 py-2 text-[13.5px] font-semibold">
                <input type="checkbox" value={code} className="mt-0.5 w-4 h-4 flex-shrink-0 accent-primary" {...register('documents')} />
                <span className="min-w-0">{t(`documents.${code}`)}</span>
              </label>
            ))}
          </fieldset>
        </Card>
        <QuestionFields control={control} register={register} errors={formState.errors} />
        <Card className="p-5">
          <label className="block text-[14px] font-bold">
            {t('request.message')}
            <textarea
              rows={4}
              maxLength={REVIEW_LIMITS.message}
              aria-invalid={!!formState.errors.message}
              className="mt-2.5 w-full rounded-xl border border-black/[0.14] bg-surface px-3.5 py-2.5 text-[13px] font-normal focus:outline-none focus:border-primary"
              {...register('message', { validate: (value) => !!value.trim() })}
            />
          </label>
          {formState.errors.message && <p role="alert" className="text-[12px] text-[#C0362C]">{t('request.messageRequired')}</p>}
        </Card>
      </div>

      <RequestSidebar documents={documents.length} questions={questions.length} petName={application.pet.name} register={register}>
        {shownError && (
          <p role="alert" className="text-[12.5px] text-[#C0362C]">
            {t(shownError === 'nothing' ? 'request.nothing' : `errors.${shownError}`)}{' '}
            {shownError === 'conflict' && (
              <button type="button" onClick={onReload} className="font-semibold underline">
                {t('reload')}
              </button>
            )}
          </p>
        )}
        <button
          type="submit"
          disabled={formState.isSubmitting}
          className="w-full min-h-[50px] rounded-xl bg-[#5B3FA8] px-3 text-[14.5px] font-semibold text-white disabled:opacity-50"
        >
          {t('request.send')}
        </button>
        <Link to={`/applications/${application.id}`} onClick={() => dropDraft(application.id)} className="flex items-center justify-center h-11 text-[13.5px] font-semibold text-[#6E6A5F]">
          {t('cancel')}
        </Link>
      </RequestSidebar>
    </form>
  );
}
