import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { AppNotification } from '@petlanka/types';
import { ICONS, notificationLink, notificationText, timeAgo } from './notificationView';

interface Props {
  notification: AppNotification;
  onRead: (id: string) => void;
  onOpen?: () => void;
}

export default function NotificationRow({ notification: n, onRead, onOpen }: Readonly<Props>) {
  const { t, i18n } = useTranslation('shell');
  const navigate = useNavigate();
  const { title, body } = notificationText(t, n, i18n.resolvedLanguage);
  const open = () => {
    if (!n.read) onRead(n.id);
    onOpen?.();
    navigate(notificationLink(n));
  };

  return (
    <button
      type="button"
      onClick={open}
      className={`w-full flex items-start gap-3 px-4 py-3.5 text-left hover:bg-surface transition-colors ${n.read ? '' : 'bg-[#FAFDF9]'}`}
    >
      <span className={`w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0 ${ICONS[n.type].color}`}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="block">
          <path d={ICONS[n.type].path} />
        </svg>
      </span>
      <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
        <span className={`block text-[13px] leading-snug ${n.read ? 'font-medium text-gray-700' : 'font-semibold text-gray-900'}`}>{title}</span>
        <span className="block text-[11.5px] text-muted mt-0.5">{body}</span>
        <span className="block text-[11px] text-muted mt-1">{timeAgo(t, n.createdAt, i18n.resolvedLanguage)}</span>
      </span>
      {!n.read && (
        <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-1.5">
          <span className="sr-only">{t('notifications.unread')}</span>
        </span>
      )}
    </button>
  );
}
