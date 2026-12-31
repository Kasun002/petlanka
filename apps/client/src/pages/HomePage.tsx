import { useTranslation } from 'react-i18next';
import RegisterPetBanner from '../components/home/RegisterPetBanner';
import HomePets from '../components/home/HomePets';
import HomeNotifications from '../components/home/HomeNotifications';
import HelpCard from '../components/home/HelpCard';

export default function HomePage() {
  const { t } = useTranslation('home');

  return (
    <div className="px-5 pt-[18px] pb-4 md:max-w-[1180px] md:mx-auto md:px-10 md:pt-8">

      {/* Desktop: greeting header row */}
      <div className="hidden md:flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[24px] font-bold font-display">{t('greeting')}</h1>
          <p className="text-[13.5px] text-[#6E6A5F] mt-1">{t('subtitle')}</p>
        </div>
        <RegisterPetBanner compact />
      </div>

      {/* Mobile: full-width CTA banner */}
      <div className="md:hidden mb-4">
        <RegisterPetBanner />
      </div>

      {/* Single-col on mobile, 2-col (2fr 1fr) on desktop */}
      <div className="md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:gap-5">

        <HomePets />

        <div className="mt-4 md:mt-0 space-y-4 min-w-0">
          <HomeNotifications />
          <HelpCard />
        </div>

      </div>
    </div>
  );
}
