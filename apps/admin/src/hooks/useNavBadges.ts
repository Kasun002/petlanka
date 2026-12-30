import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getApplications } from '../services/api/applications';

/** Fired after an assignment so the navigation badges are read again. */
export const ASSIGNMENTS_CHANGED_EVENT = 'assignments:changed';

export interface NavBadges {
  applications?: number;
  assign?: number;
}

/** A count stays undefined until known; `assign` also when the role may not assign. */
export function useNavBadges(canAssign: boolean): NavBadges {
  const { pathname } = useLocation();
  const signedIn = !!useAuth().user;
  const [changes, setChanges] = useState(0);
  const [badges, setBadges] = useState<NavBadges>({});

  useEffect(() => {
    const bump = () => setChanges((n) => n + 1);
    window.addEventListener(ASSIGNMENTS_CHANGED_EVENT, bump);
    return () => window.removeEventListener(ASSIGNMENTS_CHANGED_EVENT, bump);
  }, []);

  useEffect(() => {
    // Signing out re-renders the shell once, with the token already gone.
    if (!signedIn) return;
    let ignore = false;
    const set = (patch: NavBadges) => {
      if (!ignore) setBadges((b) => ({ ...b, ...patch }));
    };
    const skip = () => undefined; // badges are optional
    getApplications({ limit: 1 }).then(({ counts }) => set({ applications: counts.PENDING }), skip);
    if (canAssign) {
      getApplications({ assignee: 'unassigned', limit: 1 }).then(({ total }) => set({ assign: total }), skip);
    }
    return () => {
      ignore = true;
    };
  }, [signedIn, canAssign, pathname, changes]);

  return canAssign ? badges : { applications: badges.applications };
}
