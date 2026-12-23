import { useState, useEffect, useCallback, type ReactNode } from 'react';
import type { Language } from './translations';
import { LANGUAGE_KEY, setCurrentLanguage, storedLanguage, t as translate } from './translations';
import { LanguageContext, type LanguageContextValue } from './languageContextValue';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState(storedLanguage);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANGUAGE_KEY, lang);
    } catch {
      // localStorage unavailable (e.g. private browsing)
    }
    setCurrentLanguage(lang);
  }, []);

  useEffect(() => setCurrentLanguage(language), [language]);

  const t = useCallback<LanguageContextValue['t']>(
    (key, params) => translate(key, params, language),
    [language],
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
