import { useTranslation } from 'react-i18next';
import type { LicenceApplication } from '@petlanka/types';
import Card from '../ui/Card';

/** The documents sent, and the answers given to earlier requests. */
export default function SubmittedItems({ application }: Readonly<{ application: LicenceApplication }>) {
  const { t } = useTranslation('applications');
  const answered = application.infoRequests.filter((r) => r.respondedAt && r.questions.length > 0);

  return (
    <>
      <Card className="p-4">
        <h2 className="mb-2 text-[13.5px] font-bold">{t('submittedDocuments')}</h2>
        <ul className="space-y-1.5">
          {application.documents.map((doc) => (
            <li key={doc.id} className="text-[12.5px]">{t(`documents.${doc.kind}`)}</li>
          ))}
        </ul>
      </Card>
      {answered.length > 0 && (
        <Card className="p-4">
          <h2 className="mb-2 text-[13.5px] font-bold">{t('yourAnswers')}</h2>
          <dl>
            {answered.flatMap((request) =>
              request.questions.map((question, i) => (
                <div key={`${request.id}-${i}`} className="py-1.5 text-[12.5px]">
                  <dt className="text-muted">{question}</dt>
                  <dd className="whitespace-pre-line font-semibold">{request.answers[i]}</dd>
                </div>
              )),
            )}
          </dl>
        </Card>
      )}
    </>
  );
}
