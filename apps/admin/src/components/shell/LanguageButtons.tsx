import { useTranslation } from 'react-i18next';

const LANGS = [
  { code: 'en', label: 'EN' },
  { code: 'si', label: 'සි' },
  { code: 'ta', label: 'த' },
];

interface Props {
  className: string;
  buttonClassName: string;
}

export default function LanguageButtons({ className, buttonClassName }: Readonly<Props>) {
  const { i18n } = useTranslation();

  const changeLang = (code: string) => {
    i18n.changeLanguage(code);
    document.documentElement.lang = code;
  };

  return (
    <div className={className}>
      {LANGS.map(({ code, label }) => (
        <button
          key={code}
          onClick={() => changeLang(code)}
          className={i18n.resolvedLanguage === code
            ? `${buttonClassName} rounded-md bg-white text-primary`
            : `${buttonClassName} text-muted`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
