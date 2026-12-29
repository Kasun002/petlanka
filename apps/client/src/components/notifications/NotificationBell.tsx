import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClientNotification } from '../../types/notification';
import NotificationPanel from './NotificationPanel';

interface Props {
  notifications: ClientNotification[];
  onRead: (id: string) => void;
  onReadAll: () => void;
  stroke: string;
  className: string;
}

/** Each header has its own bell, so the panel's outside-click check must use that bell's ref and open state. */
export default function NotificationBell({ notifications, onRead, onReadAll, stroke, className }: Readonly<Props>) {
  const { t } = useTranslation('shell');
  const [open, setOpen] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        ref={bellRef}
        aria-label={t('notifications.title')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`w-10 h-10 md:w-[38px] md:h-[38px] rounded-xl md:rounded-[10px] flex items-center justify-center relative transition-colors ${className} ${open ? 'opacity-80' : ''}`}
      >
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block">
          <path d="M6 10a6 6 0 1 1 12 0c0 5 2 7 2 7H4s2-2 2-7" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      </button>
      {unreadCount > 0 && (
        <span className="absolute -top-[4px] -right-[4px] min-w-[16px] h-[16px] px-[3px] rounded-full bg-orange text-white text-[9px] font-bold flex items-center justify-center leading-none pointer-events-none">
          {unreadCount}
        </span>
      )}
      {open && (
        <NotificationPanel
          notifications={notifications}
          onRead={onRead}
          onReadAll={onReadAll}
          onClose={() => setOpen(false)}
          anchorRef={bellRef}
        />
      )}
    </div>
  );
}
