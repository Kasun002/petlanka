import { Link } from 'react-router-dom';

export default function BackLink({ to, children }: Readonly<{ to: string; children: React.ReactNode }>) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 py-1 -mt-1 mb-3 text-[13px] font-semibold text-[#6E6A5F]">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block flex-shrink-0">
        <path d="M15 19l-7-7 7-7" />
      </svg>
      {children}
    </Link>
  );
}
