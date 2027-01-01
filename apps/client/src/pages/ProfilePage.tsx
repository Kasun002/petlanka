import { useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useClientProfile } from '../hooks/useClientProfile';
import { logout } from '../services/api/auth';
import ProfileCard from '../components/profile/ProfileCard';
import ProfileEditForm from '../components/profile/ProfileEditForm';
import LanguageSwitcher from '../components/ui/LanguageSwitcher';
import Card from '../components/ui/Card';

const SECTION_CLS = 'text-[12.5px] font-bold text-[#6E6A5F] uppercase tracking-[0.4px] mb-2.5';

export default function ProfilePage() {
  const { t } = useTranslation('profile');
  const { clearAuth } = useAuth();
  const navigate = useNavigate();
  const { profile, isLoading, isError, save } = useClientProfile();
  const [editing, setEditing] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Offline or already expired: still sign out on this device.
    }
    // Let AuthRoute's redirect to /login run first, so that going to Welcome wins.
    flushSync(clearAuth);
    navigate('/', { replace: true });
  };

  return (
    <div className="px-5 pt-5 pb-6 md:px-10 md:pt-8 md:pb-10">
      <div className="md:max-w-[900px] md:mx-auto">
        <h1 className="page-header text-[21px] md:text-[24px] font-bold font-display mb-2 md:mb-[22px]">{t('title')}</h1>

        {editing && profile ? (
          <ProfileEditForm profile={profile} onSave={save} onDone={() => setEditing(false)} />
        ) : (
          // Logout and language stay available while the profile is loading or failed.
          <div className="flex flex-col gap-[18px] md:grid md:grid-cols-2 md:gap-x-5 md:items-start">
            <div className="md:col-start-1">
              {isLoading && <p role="status" className="text-sm text-muted">{t('loading')}</p>}
              {isError && <p role="alert" className="text-sm text-red-500">{t('loadFailed')}</p>}
              {!isLoading && !isError && profile && <ProfileCard profile={profile} onEdit={() => setEditing(true)} />}
            </div>

            <section className="md:col-start-2 md:row-start-1 md:row-span-3">
              <h2 className={SECTION_CLS}>{t('language')}</h2>
              <LanguageSwitcher variant="full" />
            </section>

            <section className="md:col-start-1">
              <h2 className={SECTION_CLS}>{t('account')}</h2>
              <Card>
                <Link to="/pets" className="flex justify-between px-[18px] py-3.5 text-[14px]">
                  {t('myPets')}
                  <span aria-hidden="true" className="text-muted">›</span>
                </Link>
              </Card>
            </section>

            <button
              type="button"
              onClick={handleLogout}
              className="md:col-start-1 flex items-center justify-center gap-2 h-12 rounded-[13px] bg-[#FBE9E7] text-[#C0362C] font-semibold text-[14px]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" />
                <path d="M16 17l5-5-5-5" /><path d="M21 12H10" />
              </svg>
              {t('logout')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
