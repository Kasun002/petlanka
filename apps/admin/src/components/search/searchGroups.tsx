import type { TFunction } from 'i18next';
import type { SearchMatches } from '../../hooks/useGlobalSearch';
import ApplicationStatusBadge from '../applications/ApplicationStatusBadge';

export interface SearchOption {
  id: string;
  to: string;
  /** Term the Owners list opens with. */
  ownerSearch?: string;
  title: string;
  detail: string;
  badge?: React.ReactNode;
}

export interface SearchGroup {
  label: string;
  options: SearchOption[];
}

const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(' · ');

/** Groups without matches are left out. `t` reads the shell namespace. */
export function searchGroups(matches: SearchMatches, term: string, t: TFunction<'shell'>): SearchGroup[] {
  const applications = matches.applications.map((a) => ({
    id: a.id,
    to: `/applications/${a.id}`,
    title: a.number,
    detail: join(a.pet.name, a.applicantName),
    badge: <ApplicationStatusBadge status={a.status} />,
  }));
  const pets = matches.pets.map((p) => ({
    id: p.id,
    to: `/pets/${p.id}`,
    title: p.name,
    detail: join(p.owner.fullName, p.microchip),
  }));
  // Owners have no page of their own: the list is opened with the same search.
  const owners = matches.owners.map((o) => ({
    id: o.id,
    to: '/owners',
    ownerSearch: term,
    title: o.fullName ?? o.email ?? o.phone ?? '—',
    detail: join(o.fullName && o.email, o.district),
  }));
  return [
    { label: t('nav.applications'), options: applications },
    { label: t('nav.petRegistry'), options: pets },
    { label: t('nav.owners'), options: owners },
  ].filter((group) => group.options.length > 0);
}
