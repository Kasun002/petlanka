import { useTranslation } from 'react-i18next';

const LANGS = [
  { code: 'si', short: 'සි', full: 'සිංහල' },
  { code: 'ta', short: 'த', full: 'தமிழ்' },
  { code: 'en', short: 'EN', full: 'English' },
];

const VARIANTS = {
  compact: {
    wrap: 'flex gap-0.5 bg-surface p-[3px] rounded-lg text-[11.5px] font-bold',
    on: 'px-2 py-[5px] rounded-md bg-white text-primary',
    off: 'px-2 py-[5px] text-muted',
  },
  full: {
    wrap: 'flex gap-2 text-[13px] font-semibold',
    on: 'flex-1 h-10 rounded-[10px] border-[1.5px] border-primary bg-primary text-white',
    off: 'flex-1 h-10 rounded-[10px] border-[1.5px] border-black/[0.14] bg-white text-[#6E6A5F]',
  },
};

export default function LanguageSwitcher({ variant = 'compact' }: Readonly<{ variant?: keyof typeof VARIANTS }>) {
  const { i18n } = useTranslation();
  const change = (code: string) => {
    i18n.changeLanguage(code);
    document.documentElement.lang = code;
  };
  const cls = VARIANTS[variant];
  return (
    <div className={cls.wrap}>
      {LANGS.map(({ code, short, full }) => (
        <button
          key={code}
          type="button"
          onClick={() => change(code)}
          aria-pressed={i18n.resolvedLanguage === code}
          className={i18n.resolvedLanguage === code ? cls.on : cls.off}
        >
          {variant === 'full' ? full : short}
        </button>
      ))}
    </div>
  );
}
