import { useTranslation } from 'react-i18next';
import FilePicker from './FilePicker';
import { PHOTO_TYPES } from './fileCheck';

interface Props {
  petName: string;
  file: File | null;
  onPick: (file: File | null) => void;
}

export default function PhotoPicker({ petName, file, onPick }: Readonly<Props>) {
  const { t } = useTranslation('apply');
  const title = petName ? t('photo.add', { name: petName }) : t('photo.addUnnamed');

  return (
    <div>
      <FilePicker
        label={title}
        types={PHOTO_TYPES}
        onPick={onPick}
        className="rounded-2xl bg-white border border-black/5 shadow-sm p-4 md:shadow-none md:border-[1.5px] md:border-dashed md:border-black/20 md:p-3.5"
      >
        <span className="flex items-center gap-3.5">
          <span className="w-14 h-14 rounded-[14px] bg-surface border border-dashed border-black/20 md:border-0 flex items-center justify-center flex-shrink-0">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9A968A" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="block">
              <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-semibold break-words">{title}</span>
            <span className="block text-[11.5px] text-muted break-all">{file ? file.name : t('photo.hint')}</span>
          </span>
        </span>
      </FilePicker>
      {file && (
        <button type="button" onClick={() => onPick(null)} className="mt-1.5 text-[12px] font-semibold text-primary">
          {t('photo.remove')}
        </button>
      )}
    </div>
  );
}
