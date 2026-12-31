import { useCallback, useEffect, useRef, useState } from 'react';
import type { NotificationList } from '@petlanka/types';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/api/notifications';
import type { Load } from './useLoad';

/** Nothing is pushed: the list is read again on navigation and when the panel opens. */
export function useNotifications(enabled: boolean, pathname: string) {
  const [state, setState] = useState<Load<NotificationList>>({ status: 'loading' });
  // Only the latest request or change may write the list.
  const version = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const reload = useCallback(() => {
    if (!enabled || !mounted.current) return;
    const mine = ++version.current;
    // ponytail: newest 50 only; add paging when people have more they want to see.
    getNotifications({ limit: 50 }).then(
      (data) => {
        if (mounted.current && mine === version.current) setState({ status: 'ready', data });
      },
      () => {
        if (!mounted.current || mine !== version.current) return;
        setState((s) => (s.status === 'ready' ? s : { status: 'error' }));
      },
    );
  }, [enabled]);

  useEffect(() => reload(), [reload, pathname]);

  const change = (update: (list: NotificationList) => NotificationList) => {
    version.current += 1;
    setState((s) => (s.status === 'ready' ? { status: 'ready', data: update(s.data) } : s));
  };

  const markRead = (id: string) => {
    change((list) => ({
      ...list,
      unread: list.unread - (list.data.some((n) => n.id === id && !n.read) ? 1 : 0),
      data: list.data.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    // Success or not, the server's answer is what counts.
    markNotificationRead(id).then(reload, reload);
  };

  const markAllRead = () => {
    change((list) => ({ ...list, unread: 0, data: list.data.map((n) => ({ ...n, read: true })) }));
    markAllNotificationsRead().then(reload, reload);
  };

  const retry = () => {
    setState({ status: 'loading' });
    reload();
  };

  return { state, reload, retry, markRead, markAllRead };
}

export type Notifications = ReturnType<typeof useNotifications>;
