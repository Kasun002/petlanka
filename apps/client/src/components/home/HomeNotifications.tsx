import { useTranslation } from 'react-i18next';
import { useNotificationsContext } from '../../context/NotificationsContext';
import NotificationItems from '../notifications/NotificationItems';

export default function HomeNotifications() {
  const { t } = useTranslation('home');
  const notifications = useNotificationsContext();

  return (
    <section>
      <h2 className="text-[15px] font-bold mb-2.5">{t('notifications')}</h2>
      <div className="bg-white rounded-2xl shadow-sm border border-black/5 overflow-hidden">
        {notifications && <NotificationItems notifications={notifications} max={3} />}
      </div>
    </section>
  );
}
