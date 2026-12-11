import React, { createContext, useCallback, useContext, useState } from 'react';

export type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  isDark: boolean;
}

function syncThemeDocumentMeta(theme: Theme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', theme === 'dark' ? '#09090B' : '#FFFFFF');
  }
  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (colorSchemeMeta) {
    colorSchemeMeta.setAttribute('content', theme);
  }
}

/**
 * Strictly resolves the initial theme: defaults to bright ('light') whenever no
 * explicit preference exists, ignoring OS dark mode. Only returns 'dark' if the
 * user previously toggled dark mode manually.
 */
function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark') return 'dark';
    if (saved === 'light') return 'light';
  } catch {
    // Ignore storage errors and fall back to bright default
  }
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark') {
    return 'dark';
  }
  return 'light';
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  resolvedTheme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
  isDark: false,
});

/**
 * ThemeProvider syncs data-theme with the pre-paint <head> script and disables
 * CSS transitions for one frame during theme switches to eliminate logo flicker.
 */
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const initial = getInitialTheme();
    syncThemeDocumentMeta(initial);
    return initial;
  });

  const applyTheme = useCallback((next: Theme) => {
    const root = document.documentElement;
    const isChanging = root.dataset.theme !== next;
    if (isChanging) {
      root.classList.add('theme-switching');
    }
    syncThemeDocumentMeta(next);
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Ignore storage errors
    }
    setThemeState(next);
    if (isChanging) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          root.classList.remove('theme-switching');
        }),
      );
    }
  }, []);

  const toggleTheme = useCallback(() => {
    applyTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, applyTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme: theme,
        setTheme: applyTheme,
        toggleTheme,
        isDark: theme === 'dark',
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  return useContext(ThemeContext);
};
