import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  step: 1 | 2;
  onBack: () => void;
}

export default function ApplyHeader({ step, onBack }: Readonly<Props>) {
  const { t } = useTranslation('apply');
  const heading = useRef<HTMLHeadingElement>(null);
  // A new step starts at the top, and screen readers hear its name.
  useEffect(() => {
    // The sticky header is always in view, so focusing it no longer scrolls the page up.
    document.documentElement.scrollTop = 0;
    heading.current?.focus();
  }, [step]);

  return (
    <header className="page-header mb-2 md:mb-7">
      <div className="flex items-center gap-3 mb-3.5 md:mb-1.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('back')}
          className="w-9 h-9 rounded-[10px] bg-white border border-black/10 flex items-center justify-center flex-shrink-0"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block">
            <path d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 ref={heading} tabIndex={-1} className="text-[17px] md:text-[24px] font-bold font-display outline-none">
          {t(`steps.${step}.title`)}
        </h1>
      </div>
      <div className="flex flex-col-reverse md:flex-col gap-1.5 md:gap-5">
        <p className="text-[11.5px] md:text-[13.5px] text-muted">
          {t('stepOf', { step, name: t(`steps.${step}.name`) })}
        </p>
        <div aria-hidden="true" className="flex gap-1.5 md:max-w-[420px]">
          {[1, 2, 3].map((n) => (
            <div key={n} className={`flex-1 h-[5px] rounded-[3px] ${n <= step ? 'bg-primary' : 'bg-black/[0.12]'}`} />
          ))}
        </div>
      </div>
    </header>
  );
}
