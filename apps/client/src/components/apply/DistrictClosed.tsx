import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export default function DistrictClosed({ district }: Readonly<{ district: string }>) {
  const { t } = useTranslation('apply');
  return (
    <div className="px-5 pt-14 pb-6 text-center md:max-w-[520px] md:mx-auto [overflow-wrap:anywhere]">
      <h1 className="text-[20px] md:text-[24px] font-bold font-display mb-2">{t('closed.title')}</h1>
      <p className="text-[13.5px] text-[#6E6A5F] leading-relaxed mb-6">{t('closed.text', { district })}</p>
      <Link to="/profile" className="flex items-center justify-center min-h-[52px] px-4 rounded-[14px] bg-primary text-white text-[15px] font-semibold hover:bg-primary-dark">
        {t('closed.profile')}
      </Link>
    </div>
  );
}
