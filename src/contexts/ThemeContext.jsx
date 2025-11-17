import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('Light');

  useEffect(() => {
    if (window.api?.getUserSettings) {
      window.api.getUserSettings().then(settings => {
        const newTheme = settings.theme || 'Light';
        setTheme(newTheme);
        if (newTheme === 'Dark') {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      });
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
