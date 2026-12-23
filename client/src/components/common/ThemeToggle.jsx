import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';

export const ThemeToggle = () => {
  const { isDark, setTheme } = useTheme();
  const { t } = useLanguage();

  return (
    <div
      className="inline-flex h-7 items-center gap-0.5 rounded-full bg-slate-100 p-0.5 shadow-inner"
      role="group"
      aria-label={t('थीम चुनें', 'Choose theme')}
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        className={`rounded-full p-0.5 transition-colors ${
          !isDark ? 'bg-white shadow-sm' : 'hover:bg-white/70'
        }`}
        aria-label={t('लाइट मोड चालू करें', 'Switch to light mode')}
        aria-pressed={!isDark}
        title={t('लाइट मोड', 'Light Mode')}
      >
        <Sun className={`h-4 w-4 ${!isDark ? 'text-amber-500' : 'text-slate-500'}`} />
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        className={`rounded-full p-0.5 transition-colors ${
          isDark ? 'bg-white shadow-sm' : 'hover:bg-white/70'
        }`}
        aria-label={t('डार्क मोड चालू करें', 'Switch to dark mode')}
        aria-pressed={isDark}
        title={t('डार्क मोड', 'Dark Mode')}
      >
        <Moon className={`h-4 w-4 ${isDark ? 'text-slate-700' : 'text-slate-500'}`} />
      </button>
    </div>
  );
};
