import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type House = 'red' | 'blue' | 'green' | 'purple' | 'none';

interface ThemeContextType {
  house: House;
  setHouse: (house: House | string) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function normalizeHouse(value: unknown): House {
  if (typeof value !== 'string') return 'none';
  const lower = value.trim().toLowerCase();
  if (lower === 'red' || lower === 'blue' || lower === 'green' || lower === 'purple') {
    return lower;
  }
  return 'none';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [house, setHouseState] = useState<House>('none');

  const setHouse = useCallback((nextHouse: House | string) => {
    setHouseState(normalizeHouse(nextHouse));
  }, []);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const stored = localStorage.getItem('theme-mode');
    if (stored) return stored === 'dark';
    return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode(prev => {
      const next = !prev;
      localStorage.setItem('theme-mode', next ? 'dark' : 'light');
      return next;
    });
  }, []);

  useEffect(() => {
    const normalized = normalizeHouse(house);
    document.body.classList.remove(
      'theme-red',
      'theme-blue',
      'theme-green',
      'theme-purple',
      'theme-RED',
      'theme-BLUE',
      'theme-GREEN',
      'theme-PURPLE'
    );

    if (normalized !== 'none') {
      document.body.classList.add(`theme-${normalized}`);
    }

    document.documentElement.dataset.house = normalized;
  }, [house]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    document.documentElement.style.colorScheme = isDarkMode ? 'dark' : 'light';
  }, [isDarkMode]);

  return (
    <ThemeContext.Provider value={{ house, setHouse, isDarkMode, toggleDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
