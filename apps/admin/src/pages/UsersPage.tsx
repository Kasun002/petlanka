import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminAccount, CreatedAdminAccount } from '@petlanka/types';
import { useAuth } from '../context/AuthContext';
import { useAccounts } from '../hooks/useAccounts';
import { ASSIGNMENTS_CHANGED_EVENT } from '../hooks/useUnassignedCount';
import { setAccountActive } from '../services/api/adminUsers';
import { userErrorKey } from '../utils/userErrorKey';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import LoadMessage from '../components/ui/LoadMessage';
import Pagination from '../components/ui/Pagination';
import DeactivateModal from '../components/users/DeactivateModal';
import PasswordModal from '../components/users/PasswordModal';
import RoleCards from '../components/users/RoleCards';
import UserFilters, { type UserFilterValues } from '../components/users/UserFilters';
import UserFormModal from '../components/users/UserFormModal';
import UsersTable from '../components/users/UsersTable';

const PER_PAGE = 10;

export default function UsersPage() {
  const { t } = useTranslation('users');
  const selfId = useAuth().user?.id;
  const [filters, setFilters] = useState<UserFilterValues>({ search: '', role: '', district: '', status: '' });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminAccount | 'new' | null>(null);
  const [leaving, setLeaving] = useState<AdminAccount | null>(null);
  const [created, setCreated] = useState<CreatedAdminAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The API rejects empty filters, so unset ones are left out.
  const { result, reload } = useAccounts({
    page,
    limit: PER_PAGE,
    search: filters.search.trim() || undefined,
    role: filters.role || undefined,
    district: filters.district || undefined,
    status: filters.status || undefined,
  });

  // The last row of a later page can leave the list (deactivated under a status filter, say).
  if (page > 1 && result.status === 'ready' && result.data.data.length === 0) {
    setPage(Math.max(1, Math.ceil(result.data.total / PER_PAGE)));
  }

  const setActive = async (user: AdminAccount, active: boolean) => {
    setBusy(true);
    setError('');
    try {
      await setAccountActive(user.id, active);
      // Deactivating returns their open applications to unassigned, so the badge is out of date.
      window.dispatchEvent(new Event(ASSIGNMENTS_CHANGED_EVENT));
    } catch (e) {
      setError(t(`errors.${userErrorKey(e)}`));
    }
    setBusy(false);
    setLeaving(null);
    reload();
  };

  return (
    <div className="space-y-5">
      <p className="text-[12.5px] text-muted">{t('subtitle')}</p>
      <RoleCards />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] font-bold">{t('title')}</h2>
        <button type="button" onClick={() => setEditing('new')} className="min-h-10 px-4 rounded-[10px] bg-primary text-white text-[13px] font-semibold hover:opacity-90">
          + {t('addUser')}
        </button>
      </div>
      {error && <p role="alert" className="text-[13px] text-[#C0362C]">{error}</p>}
      <Card>
        <UserFilters value={filters} onChange={(f) => { setFilters(f); setPage(1); }} />
        {result.status !== 'ready' && <LoadMessage status={result.status} error={t('loadError')} />}
        {result.status === 'ready' && (
          <>
            {result.data.data.length === 0 ? (
              <EmptyState message={t('empty')} />
            ) : (
              <UsersTable
                rows={result.data.data}
                selfId={selfId}
                busy={busy}
                onEdit={setEditing}
                onToggle={(user) => (user.isActive ? setLeaving(user) : void setActive(user, true))}
              />
            )}
            <Pagination total={result.data.total} perPage={PER_PAGE} current={page} onChange={setPage} />
          </>
        )}
      </Card>
      {editing && (
        <UserFormModal
          user={editing === 'new' ? undefined : editing}
          isSelf={editing !== 'new' && editing.id === selfId}
          onSaved={(account) => { setEditing(null); setCreated(account ?? null); reload(); }}
          onClose={() => setEditing(null)}
        />
      )}
      {leaving && (
        <DeactivateModal user={leaving} busy={busy} onConfirm={() => void setActive(leaving, false)} onClose={() => setLeaving(null)} />
      )}
      {created && <PasswordModal created={created} onClose={() => setCreated(null)} />}
    </div>
  );
}
