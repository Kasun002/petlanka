import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import type { AdminApplication, ApplicationDocument } from '@petlanka/types';
import { getDocument } from '../../services/api/applications';
import { downloadFile } from '../../services/downloadFile';
import Card from '../ui/Card';

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

export default function DocumentList({ application }: Readonly<{ application: AdminApplication }>) {
  const { t } = useTranslation('applications');
  const [errorKey, setErrorKey] = useState<'downloadError' | 'downloadMissing' | null>(null);

  const download = async (doc: ApplicationDocument) => {
    setErrorKey(null);
    try {
      const content = await getDocument(application.id, doc.id);
      downloadFile(content, `${application.number}-${doc.kind.toLowerCase()}.${EXTENSIONS[doc.mimeType]}`);
    } catch (error) {
      const gone = isAxiosError(error) && error.response?.status === 404;
      setErrorKey(gone ? 'downloadMissing' : 'downloadError');
    }
  };

  return (
    <Card className="p-5">
      <h3 className="text-[14px] font-bold mb-3">{t('documentsTitle')}</h3>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {application.documents.map((doc) => (
          <li key={doc.id} className="min-w-0">
            <button
              type="button"
              onClick={() => void download(doc)}
              className="w-full h-full rounded-xl border border-black/[0.1] p-3 text-left hover:border-primary"
            >
              <span className="block text-[12.5px] font-semibold">{t(`documents.${doc.kind}`)}</span>
              <span className="block text-[11.5px] text-primary font-semibold">{t('download')}</span>
              {doc.infoRequestId && <span className="block text-[11px] text-[#5B3FA8]">{t('sentOnRequest')}</span>}
            </button>
          </li>
        ))}
      </ul>
      {errorKey && <p role="alert" className="mt-2 text-[12.5px] text-[#C0362C]">{t(errorKey)}</p>}
    </Card>
  );
}
