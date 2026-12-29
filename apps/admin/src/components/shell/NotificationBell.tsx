import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import notifData from '../../data/notifications.json';
import NotificationPanel, { type Notification } from '../notifications/NotificationPanel';

export default function NotificationBell() {
  const { t } = useTranslation('shell');
  const [notifs, setNotifs] = useState<Notification[]>(notifData.list as Notification[]);
  const [notifOpen, setNotifOpen] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);

  const unreadCount = notifs.filter((n) => !n.read).length;
  const markRead = (id: string) => setNotifs((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
  const markAllRead = () => setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));

  return (
        <div className="relative">
          <button
            ref={bellRef}
            aria-label={t('notifications.title')}
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((o) => !o)}
            className={`w-9 h-9 lg:w-[38px] lg:h-[38px] rounded-[10px] border flex items-center justify-center relative transition-colors shadow-sm ${notifOpen ? 'bg-[#E3F2ED] border-primary/30' : 'bg-white border-black/[0.1] hover:bg-surface'}`}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0F7A63" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block">
              <path d="M6 10a6 6 0 1 1 12 0c0 5 2 7 2 7H4s2-2 2-7" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute -top-[4px] -right-[4px] min-w-[16px] h-[16px] px-[3px] rounded-full bg-orange text-white text-[9px] font-bold flex items-center justify-center leading-none">
                {unreadCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <NotificationPanel
              notifications={notifs}
              onRead={markRead}
              onReadAll={markAllRead}
              onClose={() => setNotifOpen(false)}
              anchorRef={bellRef}
            />
          )}
        </div>
  );
}
