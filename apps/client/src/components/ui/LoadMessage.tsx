import { useTranslation } from 'react-i18next';

export default function LoadMessage({ status }: Readonly<{ status: 'loading' | 'error' }>) {
  const { t } = useTranslation('pets');
  return (
    <p
      role={status === 'error' ? 'alert' : 'status'}
      className={`py-10 text-center text-[13px] ${status === 'error' ? 'text-[#C0362C]' : 'text-muted'}`}
    >
      {t(status === 'error' ? 'loadError' : 'loading')}
    </p>
  );
}
