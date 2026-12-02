import { useCallback, useEffect, useState } from 'react';

// Keep in sync with the inline script in index.html that applies the theme before paint.
export const THEME_KEY = 'dsa_theme';

function readSaved() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  return typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

/**
 * Light/dark theme. Follows the OS setting until the user picks one, then remembers it.
 * Applies the `dark` class on <html>, which the CSS tokens in index.css key off.
 */
export function useTheme() {
  const [saved, setSaved] = useState(readSaved);
  const [system, setSystem] = useState(systemTheme);
  const theme = saved ?? system;

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return undefined;
    const onChange = (e) => setSystem(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setSaved(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage unavailable (private mode): the choice lasts for this session only.
    }
  }, [theme]);

  return { theme, toggleTheme };
}
