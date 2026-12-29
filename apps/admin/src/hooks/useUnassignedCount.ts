import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getApplications } from '../services/api/applications';

/** Fired after an assignment so the navigation badge is read again. */
export const ASSIGNMENTS_CHANGED_EVENT = 'assignments:changed';

/** Undefined until known, or when the role may not assign. */
export function useUnassignedCount(enabled: boolean): number | undefined {
  const { pathname } = useLocation();
  const [changes, setChanges] = useState(0);
  const [count, setCount] = useState<number>();

  useEffect(() => {
    const bump = () => setChanges((n) => n + 1);
    window.addEventListener(ASSIGNMENTS_CHANGED_EVENT, bump);
    return () => window.removeEventListener(ASSIGNMENTS_CHANGED_EVENT, bump);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let ignore = false;
    getApplications({ assignee: 'unassigned', limit: 1 }).then(
      ({ total }) => {
        if (!ignore) setCount(total);
      },
      () => undefined, // the badge is optional
    );
    return () => {
      ignore = true;
    };
  }, [enabled, pathname, changes]);

  return enabled ? count : undefined;
}
