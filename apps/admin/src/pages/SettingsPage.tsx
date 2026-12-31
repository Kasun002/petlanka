import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EDIT_SETTINGS_ROLES } from '@petlanka/types';
import { useAuth } from '../context/AuthContext';
import { useLoad } from '../hooks/useLoad';
import { getSettings } from '../services/api/settings';
import { hasRole } from '../utils/roles';
import LoadMessage from '../components/ui/LoadMessage';
import SettingsForm from '../components/settings/SettingsForm';

export default function SettingsPage() {
  const { t } = useTranslation('settings');
  const canEdit = hasRole(useAuth().user?.role, EDIT_SETTINGS_ROLES);
  const [attempt, setAttempt] = useState(0);
  const settings = useLoad(String(attempt), getSettings);

  return (
    <div className="max-w-[920px] space-y-4">
      <p className="text-[12.5px] text-muted">{t('subtitle')}</p>
      {!canEdit && <p className="rounded-xl bg-[#EAF2FB] px-4 py-3 text-[12.5px] text-[#1D4ED8]">{t('readOnly')}</p>}
      {settings.status !== 'ready' ? (
        <div className="text-center">
          <LoadMessage status={settings.status} error={t('loadError')} />
          {settings.status === 'error' && (
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-semibold text-primary text-[13px] hover:underline">
              {t('retry')}
            </button>
          )}
        </div>
      ) : (
        <SettingsForm settings={settings.data} canEdit={canEdit} />
      )}
    </div>
  );
}
