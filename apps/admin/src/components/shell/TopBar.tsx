import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageButtons from './LanguageButtons';
import NotificationBell from './NotificationBell';
import { useAuth } from '../../context/AuthContext';
import { initials as toInitials } from '../../utils/initials';

const PAGE_TITLE_KEYS: Record<string, string> = {
  '/': 'nav.dashboard',
  '/applications': 'nav.applications',
  '/owners': 'nav.owners',
  '/pets': 'nav.petRegistry',
  '/reports': 'nav.reports',
  '/assign': 'nav.assignRequests',
  '/users': 'nav.usersRoles',
  '/settings': 'nav.settings',
};

// sub-pages inherit parent title
const PAGE_TITLE_PREFIXES: [string, string][] = [
  ['/applications/', 'nav.applications'],
  ['/pets/',         'nav.petRegistry'],
];

interface Props {
  onOpenMenu: () => void;
}

export default function TopBar({ onOpenMenu }: Readonly<Props>) {
  const location = useLocation();
  const { t } = useTranslation('shell');
  const role = useAuth().user?.role;

  const pageTitleKey =
    PAGE_TITLE_KEYS[location.pathname] ??
    PAGE_TITLE_PREFIXES.find(([prefix]) => location.pathname.startsWith(prefix))?.[1] ??
    'nav.dashboard';
  const pageTitle = t(pageTitleKey);

  // ponytail: display name stored at login; replace with user context when /me exists
  const displayName = localStorage.getItem('adminDisplayName') ?? 'Admin';
  const initials = toInitials(displayName);

  return (
    <header className="h-[60px] lg:h-[68px] flex-shrink-0 bg-white border-b border-black/[0.08] flex items-center gap-3 px-4 lg:px-8">
      {/* Burger (mobile only) */}
      <button
        onClick={onOpenMenu}
        className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center hover:bg-surface transition-colors flex-shrink-0"
        aria-label="Open menu"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="block">
          <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
      </button>

      {/* Page title */}
      <h1 className="text-[14px] sm:text-[16px] lg:text-[18px] leading-tight font-bold font-display flex-1 min-w-0 [overflow-wrap:anywhere]">{pageTitle}</h1>

      {/* Desktop: search + lang. Search and name wait for xl so long titles fit. */}
      <div className="hidden lg:flex items-center gap-4">
        <div className="relative hidden xl:block">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 block" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9A968A" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" /><path d="m21 21-4-4" />
          </svg>
          <input
            placeholder={t('header.searchPlaceholder')}
            className="w-[260px] h-10 rounded-[10px] border border-black/[0.14] pl-9 pr-3.5 text-[13px] bg-surface focus:outline-none focus:border-primary"
          />
        </div>
        <LanguageButtons className="flex gap-0.5 bg-surface p-[3px] rounded-lg text-[11.5px] font-bold" buttonClassName="px-2 py-[5px]" />
      </div>

      {/* Bell + avatar (always visible) */}
      <div className="flex items-center gap-2 lg:gap-3">
        <LanguageButtons className="flex lg:hidden gap-0.5 bg-surface p-[3px] rounded-lg text-[11px] font-bold" buttonClassName="px-1.5 py-1" />

        {/* Notifications bell */}
        <NotificationBell />

        {/* User avatar */}
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 lg:w-[38px] lg:h-[38px] rounded-[10px] bg-primary-dark flex items-center justify-center text-white font-bold text-[12px] lg:text-[13px] flex-shrink-0">
            {initials}
          </div>
          <div className="hidden xl:block leading-tight">
            <p className="text-[13px] font-bold max-w-[180px] truncate">{displayName}</p>
            {role && (
              <span className="text-[9.5px] font-bold tracking-wide px-1.5 py-px rounded-[5px] bg-[#E3F2ED] text-primary-dark uppercase">
                {t(`users:roles.${role}`)}
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
