import { useLanguage } from '../../context/LanguageContext';

export const LanguageToggle = () => {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className="inline-flex h-7 items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 text-xs font-semibold shadow-inner"
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => setLang('hi')}
        className={`h-6 rounded-md px-2.5 transition-colors ${
          lang === 'hi'
            ? 'bg-brand text-white shadow-sm'
            : 'text-slate-600 hover:text-ink'
        }`}
        aria-pressed={lang === 'hi'}
      >
        हिंदी
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`h-6 rounded-md px-2.5 transition-colors ${
          lang === 'en'
            ? 'bg-brand text-white shadow-sm'
            : 'text-slate-600 hover:text-ink'
        }`}
        aria-pressed={lang === 'en'}
      >
        English
      </button>
    </div>
  );
};
