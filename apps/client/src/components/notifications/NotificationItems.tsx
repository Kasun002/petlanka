import { useTranslation } from 'react-i18next';
import type { Notifications } from '../../hooks/useNotifications';
import NotificationRow from './NotificationRow';

interface Props {
  notifications: Notifications;
  max?: number;
  onOpen?: () => void;
}

/** The list with its loading, error and empty states. */
export default function NotificationItems({ notifications, max, onOpen }: Readonly<Props>) {
  const { t } = useTranslation('shell');
  const { state, retry, markRead } = notifications;

  if (state.status === 'loading') {
    return <p role="status" className="py-10 text-center text-[13px] text-muted">{t('notifications.loading')}</p>;
  }
  if (state.status === 'error') {
    return (
      <div className="py-8 px-4 text-center text-[13px]">
        <p role="alert" className="text-[#C0362C]">{t('notifications.loadError')}</p>
        <button type="button" onClick={retry} className="mt-2 font-semibold text-primary hover:underline">{t('notifications.retry')}</button>
      </div>
    );
  }
  if (state.data.data.length === 0) {
    return <p className="py-10 text-center text-[13px] text-muted">{t('notifications.empty')}</p>;
  }
  return (
    <ul className="divide-y divide-black/[0.06]">
      {state.data.data.slice(0, max).map((n) => (
        <li key={n.id}>
          <NotificationRow notification={n} onRead={markRead} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}
