import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  type Lang,
  ViewState,
  detectLangFromPath,
} from '../data/i18n';

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  currentView: ViewState;
  setCurrentView: (view: ViewState) => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>('en');
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.HUB);
  const [isDarkMode, setIsDarkMode] = useState(true);

  const setLang = (next: Lang) => {
    setLangState(next);
    document.documentElement.lang = next;
  };

  useEffect(() => {
    const onPop = () => {
      setLangState(detectLangFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        currentView,
        setCurrentView,
        isDarkMode,
        toggleTheme: () => setIsDarkMode((d) => !d),
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within an AppProvider');
  return ctx;
};
