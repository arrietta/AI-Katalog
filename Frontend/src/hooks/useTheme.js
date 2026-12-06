import { useCallback, useState } from 'react';

const current = () => document.documentElement.dataset.theme || 'dark';

export function useTheme() {
  const [theme, setTheme] = useState(current);

  const toggle = useCallback(() => {
    const next = current() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* storage unavailable */
    }
    setTheme(next);
  }, []);

  return { theme, toggle };
}
