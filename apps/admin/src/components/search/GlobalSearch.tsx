import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { OWNER_ROLES } from '@petlanka/types';
import { useAuth } from '../../context/AuthContext';
import { useGlobalSearch } from '../../hooks/useGlobalSearch';
import { passOwnerSearch } from '../../services/ownerSearch';
import { hasRole } from '../../utils/roles';
import SearchPanel, { optionId } from './SearchPanel';
import { searchGroups, type SearchOption } from './searchGroups';

export default function GlobalSearch() {
  const { t } = useTranslation('shell');
  const navigate = useNavigate();
  const panelId = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const term = text.trim();
  const result = useGlobalSearch(term, hasRole(useAuth().user?.role, OWNER_ROLES));
  const expanded = open && term !== '';
  const groups = expanded && result.status === 'ready' ? searchGroups(result.data, term, t) : [];
  const options = groups.flatMap((g) => g.options);
  const current = options[active];
  const activeId = current && optionId(panelId, current);
  const message =
    result.status !== 'ready' ? result.status : groups.length === 0 ? ('noResults' as const) : null;

  const choose = (option: SearchOption) => {
    setText('');
    setOpen(false);
    if (option.ownerSearch) passOwnerSearch(option.ownerSearch);
    navigate(option.to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // These keys drive the input method while composing; Safari reports its committing Enter as 229.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      const option = options[next];
      if (!option) return;
      setActive(next);
      document.getElementById(optionId(panelId, option))?.scrollIntoView?.({ block: 'nearest' });
    } else if (e.key === 'Enter' && current) {
      e.preventDefault();
      choose(current);
    }
  };

  return (
    <div className="relative hidden xl:block">
      <svg aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 block" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9A968A" strokeWidth="2" strokeLinecap="round">
        <circle cx="11" cy="11" r="7" /><path d="m21 21-4-4" />
      </svg>
      <input
        role="combobox"
        aria-label={t('header.searchPlaceholder')}
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        autoComplete="off"
        maxLength={100} // API limit
        value={text}
        placeholder={t('header.searchPlaceholder')}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="w-[260px] h-10 rounded-[10px] border border-black/[0.14] pl-9 pr-3.5 text-[13px] bg-surface focus:outline-none focus:border-primary"
      />
      {/* Always mounted: screen readers miss a live region that arrives with its text. */}
      <p role="status" className="sr-only">
        {expanded && message && message !== 'error' ? t(`search.${message}`) : ''}
      </p>
      {expanded && (
        <SearchPanel id={panelId} message={message} groups={groups} activeId={activeId} onChoose={choose} />
      )}
    </div>
  );
}
