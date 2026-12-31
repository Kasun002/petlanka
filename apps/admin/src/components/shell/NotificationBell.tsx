import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../hooks/useNotifications';
import NotificationPanel from '../notifications/NotificationPanel';

export default function NotificationBell() {
  const { t } = useTranslation('shell');
  const { pathname } = useLocation();
  const notifications = useNotifications(!!useAuth().user, pathname);
  const [open, setOpen] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);
  const unread = notifications.state.status === 'ready' ? notifications.state.data.unread : 0;
  const toggle = () => {
    if (!open) notifications.reload();
    setOpen(!open);
  };

  return (
    <div className="relative">
      <button
        type="button"
        ref={bellRef}
        aria-label={unread ? t('notifications.bellUnread', { count: unread }) : t('notifications.title')}
        aria-expanded={open}
        onClick={toggle}
        className={`w-9 h-9 lg:w-[38px] lg:h-[38px] rounded-[10px] border flex items-center justify-center relative transition-colors shadow-sm ${open ? 'bg-[#E3F2ED] border-primary/30' : 'bg-white border-black/[0.1] hover:bg-surface'}`}
      >
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0F7A63" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block">
          <path d="M6 10a6 6 0 1 1 12 0c0 5 2 7 2 7H4s2-2 2-7" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -top-[4px] -right-[4px] min-w-[16px] h-[16px] px-[3px] rounded-full bg-orange text-white text-[9px] font-bold flex items-center justify-center leading-none">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <NotificationPanel notifications={notifications} onClose={() => setOpen(false)} anchorRef={bellRef} />
      )}
    </div>
  );
}
