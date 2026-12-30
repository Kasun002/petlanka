import { useTranslation } from 'react-i18next';
import NavItemRow from './NavItemRow';
import { NAV_GROUPS } from './navGroups';
import { useAuth } from '../../context/AuthContext';
import { useNavBadges } from '../../hooks/useNavBadges';
import { hasRole } from '../../utils/roles';
import { ASSIGN_ROLES } from '@petlanka/types';

interface Props {
  onNavigate: () => void;
  onLogout: () => void;
}

export default function SidebarContent({ onNavigate, onLogout }: Readonly<Props>) {
  const { t } = useTranslation('shell');
  const role = useAuth().user?.role;
  const badges = useNavBadges(hasRole(role, ASSIGN_ROLES));
  const badgeFor: Record<string, number | undefined> = { '/applications': badges.applications, '/assign': badges.assign };
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => !item.roles || hasRole(role, item.roles))
      .map((item) => ({ ...item, badge: badgeFor[item.to] || undefined })),
  })).filter((group) => group.items.length > 0);

  return (
    <>
      <div className="flex items-center gap-2.5 px-2 mb-7">
        <div className="w-[34px] h-[34px] rounded-[9px] bg-primary flex items-center justify-center flex-shrink-0">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="block">
            <circle cx="7" cy="8" r="2" /><circle cx="12" cy="5.5" r="2" /><circle cx="17" cy="8" r="2" />
            <path d="M9 14.5c-2.5.7-4 2.7-3.8 5 .2 2.2 2 3.3 4 2.6 1-.4 2-.4 3 0 .5.2.9.3 1.4.1.9-.3 1.8-.3 2.6 0 2 .7 3.8-.4 4-2.6.2-2.3-1.3-4.3-3.8-5-2.3-.7-5-.7-7.4 0Z" />
          </svg>
        </div>
        <span className="font-display font-bold text-[15.5px]">PetLanka</span>
      </div>

      {groups.map((group, gi) => (
        <div key={gi} className={gi > 0 ? 'mt-2' : ''}>
          {group.headingKey && (
            <p className="text-[10.5px] font-bold text-muted tracking-wide uppercase px-[14px] mt-4 mb-1.5">
              {t(group.headingKey)}
            </p>
          )}
          {group.items.map((item) => (
            <NavItemRow key={item.to} item={item} onClick={onNavigate} />
          ))}
        </div>
      ))}

      <button
        onClick={() => { onNavigate(); onLogout(); }}
        className="mt-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-[#C0362C] hover:bg-red-50 transition-colors"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
          <path d="M10 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" />
          <path d="M16 17l5-5-5-5" /><path d="M21 12H10" />
        </svg>
        {t('nav.logout')}
      </button>
    </>
  );
}
