import { useTranslation } from 'react-i18next';

interface Props {
  status: 'loading' | 'error';
  /** Replaces the pet wording of the error. */
  error?: string;
}

export default function LoadMessage({ status, error }: Readonly<Props>) {
  const { t } = useTranslation('pets');
  return (
    <p
      role={status === 'error' ? 'alert' : 'status'}
      className={`py-10 text-center text-[13px] ${status === 'error' ? 'text-[#C0362C]' : 'text-muted'}`}
    >
      {status === 'error' ? (error ?? t('loadError')) : t('loading')}
    </p>
  );
}
