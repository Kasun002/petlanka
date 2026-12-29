import { Link } from 'react-router-dom';

interface Props {
  backTo: string;
  backLabel: string;
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}

export default function ReviewHeader({ backTo, backLabel, title, subtitle, children }: Readonly<Props>) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        to={backTo}
        aria-label={backLabel}
        className="w-9 h-9 rounded-[10px] bg-white border border-black/[0.08] flex items-center justify-center flex-shrink-0"
      >
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block">
          <path d="M9 3L4 7l5 4" />
        </svg>
      </Link>
      <div className="min-w-0 flex-1 basis-[200px]">
        <h2 className="text-[17px] font-bold">{title}</h2>
        <p className="text-[12px] text-muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}
