import { useTranslation } from 'react-i18next';
import FilePicker from './FilePicker';

interface Props {
  label: string;
  file: File | null;
  types: string[];
  onPick: (file: File) => void;
}

export default function DocumentRow({ label, file, types, onPick }: Readonly<Props>) {
  const { t } = useTranslation('apply');

  return (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-black/[0.06] last:border-b-0 text-[13px] md:text-[13.5px]">
      <span className="flex items-start gap-2 min-w-0">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0 mt-0.5">
          <path d="M6 3h8l4 4v14H6zM14 3v4h4" />
        </svg>
        <span className="min-w-0 break-words">
          {label}
          {file && <span className="block text-[11.5px] text-muted break-all">{file.name}</span>}
        </span>
      </span>
      <FilePicker label={label} types={types} onPick={onPick} className="rounded text-right font-semibold">
        {file && <span className="block text-[#1E8A5F]">{t('documents.uploaded')}</span>}
        <span className={file ? 'block text-[11.5px] text-muted' : 'block text-primary'}>
          {t(file ? 'documents.change' : 'documents.choose')}
        </span>
      </FilePicker>
    </div>
  );
}
