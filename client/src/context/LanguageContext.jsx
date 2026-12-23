import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const STORAGE_KEY = 'sb_lang';
const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'en' || saved === 'hi' ? saved : 'hi';
    } catch {
      return 'hi';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    if (next === 'hi' || next === 'en') setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'hi' ? 'en' : 'hi'));
  }, []);

  /**
   * Inline translation helper: t('हिंदी टेक्स्ट', 'English text')
   */
  const t = useCallback((hi, en) => (lang === 'en' ? en : hi), [lang]);

  /**
   * Picks localized field from DB objects like Category or Location ({ nameHindi, name })
   */
  const pickName = useCallback(
    (item) => {
      if (!item) return '';
      if (lang === 'en') return item.name || item.nameHindi || '';
      return item.nameHindi || item.name || '';
    },
    [lang]
  );

  const formatDate = useCallback(
    (dateValue, includeTime = false) => {
      if (!dateValue) return '';
      const date = new Date(dateValue);
      if (Number.isNaN(date.getTime())) return '';
      const locale = lang === 'en' ? 'en-IN' : 'hi-IN';
      const opts = {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
      };
      return new Intl.DateTimeFormat(locale, opts).format(date);
    },
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{ lang, isEnglish: lang === 'en', setLang, toggleLang, t, pickName, formatDate }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
};
