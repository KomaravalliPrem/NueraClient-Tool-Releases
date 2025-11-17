import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('Light');

  const applyTheme = (newTheme) => {
    setTheme(newTheme);
    if (newTheme === 'Dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  useEffect(() => {
    if (window.api?.getUserSettings) {
      window.api.getUserSettings().then(settings => {
        applyTheme(settings.theme || 'Light');
      });
    }

    const handleThemeChange = (e) => {
      if (e.detail?.theme) {
        applyTheme(e.detail.theme);
      }
    };

    window.addEventListener('user-settings-changed', handleThemeChange);

    return () => {
      window.removeEventListener('user-settings-changed', handleThemeChange);
    };
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme: applyTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
