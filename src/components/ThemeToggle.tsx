import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useApp();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#1B2028] text-[#14171A] dark:text-[#F4F5F6] hover:bg-[#F3F3EF] dark:hover:bg-[#242B35] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-600 ${
        compact ? 'h-9 w-9' : 'px-3 py-1.5 text-xs font-medium'
      }`}
    >
      {theme === 'dark' ? (
        <>
          <Sun className="w-4 h-4 text-emerald-400" />
          {!compact && <span>Light</span>}
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-[#535C65]" />
          {!compact && <span>Dark</span>}
        </>
      )}
    </button>
  );
}
