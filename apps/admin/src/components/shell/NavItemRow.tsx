import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { NavItem } from './navGroups';

export default function NavItemRow({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  const { t } = useTranslation('shell');
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-colors ${
          isActive ? 'bg-[#E3F2ED] text-primary' : 'text-gray-700 hover:bg-surface'
        }`
      }
    >
      {item.icon}
      <span className="flex-1">{t(item.labelKey)}</span>
      {item.badge !== undefined && (
        <span className={`${item.badgeClass ?? 'bg-orange'} text-white text-[10.5px] font-bold px-1.5 py-px rounded-[6px]`}>
          {item.badge}
        </span>
      )}
    </NavLink>
  );
}
