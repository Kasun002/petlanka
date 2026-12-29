import { useTranslation } from 'react-i18next';
import type { ClientProfile } from '@petlanka/types';
import { getInitials } from './getInitials';

interface Props {
  profile: ClientProfile;
  onEdit: () => void;
}

export default function ProfileCard({ profile, onEdit }: Readonly<Props>) {
  const { t } = useTranslation('profile');
  const initials = getInitials(profile.fullName);
  const contacts = [profile.phone, profile.email].filter(Boolean).join(' · ');

  return (
    <div className="bg-white rounded-2xl border border-black/5 p-[18px] md:p-[22px] flex items-center gap-3.5 md:gap-4">
      <div aria-hidden="true" className="w-14 h-14 md:w-[60px] md:h-[60px] rounded-2xl bg-primary flex items-center justify-center text-white font-bold text-[19px] flex-shrink-0">
        {initials}
      </div>
      <div className="flex-1 min-w-0 break-words">
        <p className="font-bold text-[16px] md:text-[17px]">{profile.fullName ?? '—'}</p>
        {profile.nic && <p className="text-[12.5px] text-muted mt-0.5">{t('nicShort', { nic: profile.nic })}</p>}
        <p className="text-[12.5px] text-muted">{contacts}</p>
      </div>
      <button type="button" onClick={onEdit} aria-label={t('edit')} className="p-2 rounded-lg text-muted hover:bg-surface">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 20l.9-3.6L16.6 4.7a1.5 1.5 0 0 1 2.1 0l.6.6a1.5 1.5 0 0 1 0 2.1L7.6 19.1 4 20Z" />
        </svg>
      </button>
    </div>
  );
}
