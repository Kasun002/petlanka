import { createContext, useContext } from 'react';
import type { Notifications } from '../hooks/useNotifications';

/** One list for both header bells and the home card. */
export const NotificationsContext = createContext<Notifications | null>(null);

export const useNotificationsContext = () => useContext(NotificationsContext);
