'use client';

import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { Lang } from './i18n';
import { initializeSettings, saveSettings } from './db';

interface LangContextType {
  lang: Lang;
  setLang: (l: Lang) => void;
}

const LangContext = createContext<LangContextType>({ lang: 'en', setLang: () => {} });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initializeSettings().then(s => {
      setLangState(s.language);
      setReady(true);
    });
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    saveSettings({ defaultInstallmentMonths: 12, interestRate: 40, language: l, dueDay: 10 });
  };

  if (!ready) return <div className="flex items-center justify-center min-h-screen text-lg">Loading...</div>;

  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}
