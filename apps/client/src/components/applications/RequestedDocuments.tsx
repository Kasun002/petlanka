import { useTranslation } from 'react-i18next';
import type { RequestDocumentCode } from '@petlanka/types';
import type { RequestFiles } from '../../services/api/applications';
import FilePicker from '../apply/FilePicker';
import { DOCUMENT_TYPES, PHOTO_TYPES } from '../apply/fileCheck';

interface Props {
  codes: RequestDocumentCode[];
  files: RequestFiles;
  onPick: (code: RequestDocumentCode, file: File) => void;
  showMissing: boolean;
}

export default function RequestedDocuments({ codes, files, onPick, showMissing }: Readonly<Props>) {
  const { t } = useTranslation('applications');

  return (
    <section>
      <h2 className="mb-2.5 text-[14px] font-bold">{t('documentsNeeded')}</h2>
      <ul className="space-y-2.5">
        {codes.map((code) => {
          const file = files[code];
          const label = t(`documents.${code}`);
          return (
            <li key={code}>
              <FilePicker
                label={label}
                types={code === 'PET_PHOTO' ? PHOTO_TYPES : DOCUMENT_TYPES}
                onPick={(picked) => onPick(code, picked)}
                className="rounded-2xl border border-black/10 bg-white p-3.5"
              >
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="min-w-0 flex-1 basis-[180px]">
                    <span className="block text-[13px] font-semibold">{label}</span>
                    <span className="block text-[11px] text-muted">
                      {file ? file.name : t(code === 'PET_PHOTO' ? 'photoHint' : 'fileHint')}
                    </span>
                  </span>
                  <span className="text-[11.5px] font-bold text-primary">
                    {file ? t('change') : (
                      <>
                        <span className="md:hidden">{t('tapUpload')}</span>
                        <span className="hidden md:inline">{t('clickUpload')}</span>
                      </>
                    )}
                  </span>
                </span>
              </FilePicker>
              {showMissing && !file && (
                <p role="alert" className="mt-1 text-xs text-[#C0362C]">{t('documentRequired')}</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
