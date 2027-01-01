import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useLoadClientProfile } from '../hooks/useClientProfile';
import { getInitials } from '../components/profile/getInitials';
import LanguageSwitcher from '../components/ui/LanguageSwitcher';
import NotificationBell from '../components/notifications/NotificationBell';
import { NotificationsContext } from '../context/NotificationsContext';
import { useNotifications } from '../hooks/useNotifications';
import { useSettings } from '../hooks/useSettings';

export default function AppShell() {
  const { user } = useAuth();
  const { t } = useTranslation('shell');
  const { pathname } = useLocation();
  // design: on mobile, Profile and applications have no header; the apply and respond screens have no tab bar
  const noTabs = pathname === '/apply' || pathname.endsWith('/respond');
  const noHeader = noTabs || pathname === '/profile' || pathname.startsWith('/applications/');
  const profileState = useLoadClientProfile(!!user);
  const name = profileState.profile?.fullName;

  const notifications = useNotifications(!!user, pathname);
  const settings = useSettings(!!user);
  const brand = settings.status === 'ready' ? settings.data.organisationName : 'PetLanka';

  const TABS = [
    {
      to: '/home', label: t('nav.home'),
      icon: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block"><path d="M3 11.5 12 4l9 7.5" /><path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9" /></svg>,
    },
    {
      to: '/pets', label: t('nav.myPets'),
      icon: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="block"><circle cx="7" cy="8.5" r="1.6" /><circle cx="12" cy="6" r="1.6" /><circle cx="17" cy="8.5" r="1.6" /><path d="M8.5 13.2c-2 .6-3.2 2.2-3 4 .2 1.8 1.8 2.8 3.5 2.2.9-.3 1.7-.3 2.6 0l.4.1c.9.3 1.7.3 2.6 0 1.7-.6 3.3-1.6 3.5-3.4.2-1.8-1-3.4-3-4-2.1-.6-4.5-.6-6.6 0Z" /></svg>,
    },
    {
      to: '/apply', label: t('nav.apply'),
      icon: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="block"><path d="M12 5v14M5 12h14" /></svg>,
    },
    {
      to: '/profile', label: t('nav.profile'),
      icon: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20c1.4-3.6 4.3-5.5 7.5-5.5s6.1 1.9 7.5 5.5" /></svg>,
    },
  ];

  const NAV_LINKS = [
    { to: '/home', label: t('nav.home') },
    { to: '/pets', label: t('nav.myPets') },
    { to: '/apply', label: t('nav.apply') },
    { to: '/profile', label: t('nav.profile') },
  ];

  return (
    <NotificationsContext.Provider value={notifications}>
    <div className="min-h-screen bg-surface flex flex-col font-body">
      {/* Mobile top header */}
      {!noHeader && <header className="md:hidden sticky top-0 z-20 bg-primary rounded-b-[22px] px-[22px] pt-[22px] pb-4 flex-shrink-0 [@media(max-height:500px)]:pt-2 [@media(max-height:500px)]:pb-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-[12.5px] text-white/75 mb-0.5 [@media(max-height:500px)]:hidden">{t('header.greeting')}</p>
            {name && <h1 className="text-[20px] font-bold text-white font-display line-clamp-2 [@media(max-height:500px)]:line-clamp-1">{name}</h1>}
          </div>
          <NotificationBell stroke="#fff" className="bg-white/[0.14]" />
        </div>
      </header>}

      {/* Desktop top nav */}
      <header className="hidden md:flex md:sticky md:top-0 z-20 h-[72px] bg-white border-b border-black/[0.08] px-4 lg:px-10 items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3 lg:gap-10">
          <div className="flex items-center gap-2.5">
            <div className="w-[34px] h-[34px] rounded-[9px] bg-primary flex items-center justify-center">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="block">
                <circle cx="7" cy="8.5" r="1.6" /><circle cx="12" cy="6" r="1.6" /><circle cx="17" cy="8.5" r="1.6" />
                <path d="M8.5 13.2c-2 .6-3.2 2.2-3 4 .2 1.8 1.8 2.8 3.5 2.2.9-.3 1.7-.3 2.6 0l.4.1c.9.3 1.7.3 2.6 0 1.7-.6 3.3-1.6 3.5-3.4.2-1.8-1-3.4-3-4-2.1-.6-4.5-.6-6.6 0Z" />
              </svg>
            </div>
            {/* The clamp needs its own element: a responsive display class on it would override the clamp. */}
            <div className="hidden lg:block max-w-[180px]">
              <span className="font-display font-bold text-[15.5px] leading-tight line-clamp-2 [overflow-wrap:anywhere]">{brand}</span>
            </div>
          </div>
          <nav className="flex lg:gap-1">
            {NAV_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `px-1.5 lg:px-3 py-1.5 rounded-lg text-[12px] lg:text-[13.5px] font-medium transition-colors ${isActive ? 'bg-[#E3F2ED] text-primary' : 'text-gray-600 hover:bg-surface'}`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2 lg:gap-3.5">
          <LanguageSwitcher />
          <NotificationBell stroke="#0F7A63" className="bg-white border border-black/[0.1] shadow-sm hover:bg-surface" />
          {name && (
            <div aria-hidden="true" className="w-[38px] h-[38px] rounded-[10px] bg-primary flex items-center justify-center text-white font-bold text-[13px]">
              {getInitials(name)}
            </div>
          )}
        </div>
      </header>

      {/* Page content */}
      <main className={`flex-1 min-w-0 ${noTabs ? '' : 'pb-[72px]'} md:pb-0`}>
        <Outlet context={profileState} />
      </main>

      {/* Mobile bottom tab bar */}
      {!noTabs && <nav className="md:hidden fixed bottom-0 left-0 right-0 flex gap-1.5 px-1 bg-white border-t border-black/[0.08] pb-3.5 pt-2.5 z-10">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center text-center gap-0.5 text-[10.5px] font-medium transition-colors ${isActive ? 'text-primary' : 'text-gray-400'}`
            }
          >
            {tab.icon}
            {tab.label}
          </NavLink>
        ))}
      </nav>}
    </div>
    </NotificationsContext.Provider>
  );
}
