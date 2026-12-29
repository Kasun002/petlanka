import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fileError } from './fileCheck';

interface Props {
  /** Accessible name of the file input. */
  label: string;
  types: string[];
  onPick: (file: File) => void;
  className?: string;
  children: React.ReactNode;
}

export default function FilePicker({ label, types, onPick, className = '', children }: Readonly<Props>) {
  const { t } = useTranslation('apply');
  const [error, setError] = useState<ReturnType<typeof fileError>>(null);

  const handleChange = (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = ''; // so the same file can be picked again
    if (!file) return;
    const problem = fileError(file, types);
    setError(problem);
    if (!problem) onPick(file);
  };

  return (
    <div>
      <label className={`block cursor-pointer focus-within:ring-2 focus-within:ring-primary ${className}`}>
        <input
          type="file"
          aria-label={label}
          accept={types.join(',')}
          className="sr-only"
          onChange={(e) => handleChange(e.target)}
        />
        {children}
      </label>
      {error && <p role="alert" className="mt-1 text-xs text-[#C0362C]">{t(`files.${error}`)}</p>}
    </div>
  );
}
