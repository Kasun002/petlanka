import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Notifications } from '../../hooks/useNotifications';
import NotificationItems from './NotificationItems';

interface Props {
  notifications: Notifications;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
}

export default function NotificationPanel({ notifications, onClose, anchorRef }: Readonly<Props>) {
  const { t } = useTranslation('shell');
  const panelRef = useRef<HTMLDivElement>(null);
  const { state, markAllRead } = notifications;
  const unread = state.status === 'ready' ? state.data.unread : 0;

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Give focus back to the bell unless the user has moved on to something else.
      const focused = document.activeElement;
      if (focused === document.body || panelRef.current?.contains(focused)) anchorRef.current?.focus();
      onClose();
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose, anchorRef]);

  return (
    <div
      ref={panelRef}
      className="fixed inset-x-4 top-[68px] z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+10px)] sm:w-[340px] bg-white rounded-2xl shadow-xl border border-black/[0.08] overflow-hidden text-left"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-black/[0.06]">
        <h2 className="text-[14px] font-bold">{t('notifications.title')}</h2>
        {unread > 0 && (
          <button type="button" onClick={markAllRead} className="text-[11.5px] text-primary font-semibold text-right hover:underline">
            {t('notifications.markAllRead')}
          </button>
        )}
      </div>
      <div className="max-h-[min(380px,60vh)] overflow-y-auto">
        <NotificationItems notifications={notifications} onOpen={onClose} />
      </div>
    </div>
  );
}
