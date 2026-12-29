import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Pet } from '@petlanka/types';
import PetListItem from './PetListItem';

const TABS = ['all', 'ACTIVE', 'EXPIRES'] as const;

// ponytail: filters the loaded pets (one API page, max 50); add a status query if owners ever exceed that.
export default function PetList({ pets }: Readonly<{ pets: Pet[] }>) {
  const { t } = useTranslation('pets');
  const [tab, setTab] = useState<(typeof TABS)[number]>('all');
  const shown = tab === 'all' ? pets : pets.filter((pet) => pet.status === tab);

  return (
    <>
      {/* Status tabs are in the web design only */}
      <div role="group" aria-label={t('filterLabel')} className="hidden md:flex gap-1.5 bg-white p-1.5 rounded-xl border border-black/[0.08] w-fit mb-5">
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold ${tab === value ? 'bg-primary text-white' : 'text-[#6E6A5F] hover:bg-surface'}`}
          >
            {t(`tabs.${value}`, { count: pets.length })}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="py-10 text-center text-[13px] text-muted">{t('noMatch')}</p>}
      <div className="space-y-3 md:grid md:grid-cols-3 md:gap-4 md:space-y-0">
        {shown.map((pet) => <PetListItem key={pet.id} pet={pet} />)}
      </div>
      <p className="md:hidden py-4 text-center text-[12.5px] text-muted">{t('allRegistered')}</p>
    </>
  );
}
