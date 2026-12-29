import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import type { AdminApplicationListItem } from '@petlanka/types';
import { assignApplications } from '../services/api/assignments';
import { ASSIGNMENTS_CHANGED_EVENT } from './useUnassignedCount';

export function useAssign() {
  const { t } = useTranslation('assign');
  const [targets, setTargets] = useState<AdminApplicationListItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  /** Bumped when what is on screen may be out of date. */
  const [version, setVersion] = useState(0);

  const open = (applications: AdminApplicationListItem[]) => {
    setTargets(applications);
    setError('');
    setNotice('');
  };

  const reload = () => {
    setTargets(null);
    setVersion((v) => v + 1);
    window.dispatchEvent(new Event(ASSIGNMENTS_CHANGED_EVENT));
  };

  const confirm = async (assigneeId: string) => {
    if (!targets) return;
    setBusy(true);
    setError('');
    try {
      await assignApplications({
        assignments: targets.map((a) => ({
          applicationId: a.id,
          assigneeId,
          previousAssigneeId: a.assignee?.id ?? null,
        })),
      });
      reload();
    } catch (e) {
      const status = isAxiosError(e) ? e.response?.status : undefined;
      // Changed, closed or gone under us, or the reviewer is no longer active: read everything again.
      if (status === 409 || status === 404 || status === 400) {
        setNotice(t(status === 400 ? 'errors.invalid' : 'errors.conflict'));
        reload();
      } else {
        setError(t('errors.generic'));
      }
    }
    setBusy(false);
  };

  return { targets, busy, error, notice, version, open, close: () => setTargets(null), confirm };
}
