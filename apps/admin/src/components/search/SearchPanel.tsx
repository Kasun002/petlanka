import { useTranslation } from 'react-i18next';
import type { SearchGroup, SearchOption } from './searchGroups';

interface Props {
  id: string;
  message: 'loading' | 'error' | 'noResults' | null;
  groups: SearchGroup[];
  activeId: string | undefined;
  onChoose: (option: SearchOption) => void;
}

export const optionId = (panelId: string, option: SearchOption) => `${panelId}-${option.id}`;

export default function SearchPanel({ id, message, groups, activeId, onChoose }: Readonly<Props>) {
  const { t } = useTranslation('shell');

  return (
    <div
      // keeps focus in the box, so a click is not lost to its blur
      onMouseDown={(e) => e.preventDefault()}
      className="absolute left-0 top-full z-30 mt-2 w-[360px] max-h-[70vh] overflow-y-auto rounded-xl border border-black/[0.1] bg-white shadow-lg"
    >
      {message && (
        <p
          // loading and no results are announced by the box's own status region
          role={message === 'error' ? 'alert' : undefined}
          aria-hidden={message === 'error' ? undefined : true}
          className={`px-4 py-6 text-center text-[13px] ${message === 'error' ? 'text-[#C0362C]' : 'text-muted'}`}
        >
          {t(`search.${message}`)}
        </p>
      )}
      <div id={id} role="listbox" aria-label={t('search.results')}>
        {groups.map((group) => (
          <div key={group.label} role="group" aria-label={group.label} className="py-1.5 border-b border-black/[0.06] last:border-0">
            <p aria-hidden="true" className="px-4 py-1 text-[10.5px] font-bold uppercase tracking-wide text-muted">{group.label}</p>
            {group.options.map((option) => {
              const elementId = optionId(id, option);
              return (
                <div
                  key={option.id}
                  id={elementId}
                  role="option"
                  aria-selected={elementId === activeId}
                  onClick={() => onChoose(option)}
                  className="flex cursor-pointer items-center gap-3 px-4 py-2 hover:bg-surface aria-selected:bg-[#E3F2ED]"
                >
                  <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <p className="text-[13px] font-semibold text-gray-900">{option.title}</p>
                    <p className="text-[12px] text-muted">{option.detail}</p>
                  </div>
                  {option.badge}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
