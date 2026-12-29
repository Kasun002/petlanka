import { useTranslation } from 'react-i18next';
import { formatDate } from '@petlanka/i18n';
import type { InfoRequest } from '@petlanka/types';
import Card from '../ui/Card';

export default function RequestHistory({ requests }: Readonly<{ requests: InfoRequest[] }>) {
  const { t, i18n } = useTranslation('applications');
  if (requests.length === 0) return null;
  const date = (iso: string) => formatDate(iso, i18n.resolvedLanguage);

  return (
    <Card className="p-5">
      <h3 className="text-[14px] font-bold mb-3">{t('history.title')}</h3>
      <ul className="space-y-4">
        {requests.map((request) => (
          <li key={request.id} className="text-[12.5px]">
            <p className="font-semibold text-[#5B3FA8]">
              {t('history.requested', { date: date(request.requestedAt) })} ·{' '}
              {request.respondedAt
                ? t('history.responded', { date: date(request.respondedAt) })
                : t('history.due', { date: date(request.respondBy) })}
            </p>
            <p className="mt-1 whitespace-pre-line">{request.message}</p>
            {request.documents.length > 0 && (
              <p className="mt-1 text-muted">{request.documents.map((code) => t(`documents.${code}`)).join(' · ')}</p>
            )}
            <dl>
              {request.questions.map((question, i) => (
                <div key={i} className="mt-2">
                  <dt className="text-muted">{question}</dt>
                  <dd className="font-semibold whitespace-pre-line">{request.answers[i] ?? '—'}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </Card>
  );
}
