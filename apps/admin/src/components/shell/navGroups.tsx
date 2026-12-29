import { ASSIGN_ROLES, MANAGE_USERS_ROLES, type RoleName } from '@petlanka/types';
import dashboardData from '../../data/dashboard.json';

const { navBadges } = dashboardData;

export type NavItem = { to: string; labelKey: string; badge?: number; badgeClass?: string; roles?: readonly RoleName[]; icon: React.ReactNode };
export type NavGroup = { headingKey?: string; items: NavItem[] };

// All nav SVGs use viewBox="0 0 24 24" — coordinates are in 24-unit space
export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      {
        to: '/', labelKey: 'nav.dashboard',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" className="block flex-shrink-0">
            <rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" />
            <rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" />
          </svg>
        ),
      },
      {
        to: '/applications', labelKey: 'nav.applications', badge: navBadges.applications,
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
            <path d="M4 15 7 5h10l3 10" /><path d="M4 15v5a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 20v-5" />
            <path d="M4 15h5l1.5 2h3L15 15h5" />
          </svg>
        ),
      },
      {
        to: '/pets', labelKey: 'nav.petRegistry',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
            <circle cx="7" cy="8" r="2" /><circle cx="12" cy="5.5" r="2" /><circle cx="17" cy="8" r="2" />
            <path d="M9 14.5c-2.5.7-4 2.7-3.8 5 .2 2.2 2 3.3 4 2.6 1-.4 2-.4 3 0 .5.2.9.3 1.4.1.9-.3 1.8-.3 2.6 0 2 .7 3.8-.4 4-2.6.2-2.3-1.3-4.3-3.8-5-2.3-.7-5-.7-7.4 0Z" />
          </svg>
        ),
      },
      {
        to: '/owners', labelKey: 'nav.owners',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
            <circle cx="9" cy="7" r="3.5" /><path d="M2 21c1-4 3.5-6 7-6s6 2 7 6" />
            <circle cx="18.5" cy="8.5" r="2.5" /><path d="M16 14.5c2.5.5 4 2.3 4.5 5" />
          </svg>
        ),
      },
      {
        to: '/reports', labelKey: 'nav.reports',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
            <path d="M4 20V12M9 20V6M14 20v-8M19 20v-5M4 20h15" />
          </svg>
        ),
      },
    ],
  },
  {
    headingKey: 'nav.operations',
    items: [
      {
        to: '/assign', labelKey: 'nav.assignRequests', roles: ASSIGN_ROLES, badgeClass: 'bg-[#2461C7]',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
            <rect x="5" y="4" width="14" height="17" rx="2" />
            <path d="M9 4V3a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1" />
            <path d="M9 13l2 2 4-4" />
          </svg>
        ),
      },
    ],
  },
  {
    headingKey: 'nav.administration',
    items: [
      {
        to: '/users', labelKey: 'nav.usersRoles', roles: MANAGE_USERS_ROLES,
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
            <circle cx="9" cy="7" r="3.5" /><path d="M2 21c1-4 3.5-6 7-6s6 2 7 6" />
            <path d="M18 9l3-1v3c0 2.5-1.3 4-3 4.8-1.7-.8-3-2.3-3-4.8V8l3 1Z" />
          </svg>
        ),
      },
      {
        to: '/settings', labelKey: 'nav.settings',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 13.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V20a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H4a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10 4.6V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H20a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
          </svg>
        ),
      },
    ],
  },
];
