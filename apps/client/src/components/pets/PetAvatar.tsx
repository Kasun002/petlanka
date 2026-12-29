import { speciesStyle } from './speciesStyle';

interface Props {
  species: string;
  /** Tailwind size and radius classes of the tile. */
  className?: string;
  iconSize?: number;
}

export default function PetAvatar({ species, className = 'w-[52px] h-[52px] rounded-[14px]', iconSize = 24 }: Readonly<Props>) {
  const style = speciesStyle(species);
  return (
    <div className={`flex items-center justify-center flex-shrink-0 ${className}`} style={{ background: style.bg }}>
      <svg aria-hidden="true" width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke={style.stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="block">
        <circle cx="7" cy="8.5" r="1.5" />
        <circle cx="12" cy="6" r="1.5" />
        <circle cx="17" cy="8.5" r="1.5" />
        <path d="M8.5 13.2c-2 .6-3.2 2.2-3 4 .2 1.8 1.8 2.8 3.5 2.2.9-.3 1.7-.3 2.6 0l.4.1c.9.3 1.7.3 2.6 0 1.7-.6 3.3-1.6 3.5-3.4.2-1.8-1-3.4-3-4-2.1-.6-4.5-.6-6.6 0Z" />
      </svg>
    </div>
  );
}
