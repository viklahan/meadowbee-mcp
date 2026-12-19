import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemePreference = 'auto' | 'day' | 'night';
export type ResolvedTheme = 'day' | 'night';
export type DayPeriod = 'morning' | 'sunny' | 'dusk';

const STORAGE_KEY = 'meadowbee_theme_v1';
const DAY_META_COLOR = '#FBFDF7';
const NIGHT_META_COLOR = '#111A14';

export function getDayPeriodForHour(hour: number): DayPeriod {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'sunny';
  return 'dusk';
}

export function resolveThemeForHour(pref: ThemePreference, hour: number): ResolvedTheme {
  if (pref === 'day' || pref === 'night') return pref;
  return hour >= 19 || hour < 6 ? 'night' : 'day';
}

export function getPeriodLabel(theme: ResolvedTheme, dayPeriod: DayPeriod): string {
  if (theme === 'night') return 'Night Meadow';
  if (dayPeriod === 'morning') return 'Morning Dew';
  if (dayPeriod === 'sunny') return 'Sunny Meadow';
  return 'Golden Dusk';
}

function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'day' || raw === 'night' || raw === 'auto') return raw;
  } catch {
    // Ignore storage access errors in private browsing
  }
  return 'auto';
}

function applyThemeToDocument(theme: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const isNight = theme === 'night';
  document.documentElement.classList.toggle('dark', isNight);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isNight ? NIGHT_META_COLOR : DAY_META_COLOR);
  }
}

interface ThemeContextValue {
  preference: ThemePreference;
  theme: ResolvedTheme;
  isNight: boolean;
  dayPeriod: DayPeriod;
  periodLabel: string;
  setPreference: (next: ThemePreference) => void;
  toggleDayNight: () => void;
  cyclePreference: () => void;
  resetToAuto: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference);
  const [currentHour, setCurrentHour] = useState<number>(() => new Date().getHours());

  const theme = useMemo(
    () => resolveThemeForHour(preference, currentHour),
    [preference, currentHour]
  );
  const dayPeriod = useMemo(() => getDayPeriodForHour(currentHour), [currentHour]);
  const isNight = theme === 'night';
  const periodLabel = useMemo(() => getPeriodLabel(theme, dayPeriod), [theme, dayPeriod]);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  // Keep local-time automatic switching live across sunrise (6:00) and nightfall (19:00)
  useEffect(() => {
    const refreshClock = () => {
      const nextHour = new Date().getHours();
      setCurrentHour((prev) => (prev === nextHour ? prev : nextHour));
    };
    const handleVisibility = () => {
      if (!document.hidden) refreshClock();
    };
    const interval = window.setInterval(refreshClock, 30_000);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', refreshClock);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', refreshClock);
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const toggleDayNight = useCallback(() => {
    setPreferenceState((prev) => {
      const resolved = resolveThemeForHour(prev, new Date().getHours());
      const next: ThemePreference = resolved === 'night' ? 'day' : 'night';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Cycles cleanly: Auto -> opposite manual theme -> other manual theme -> Auto
  const cyclePreference = useCallback(() => {
    setPreferenceState((prev) => {
      const autoTheme = resolveThemeForHour('auto', new Date().getHours());
      let next: ThemePreference;
      if (prev === 'auto') {
        next = autoTheme === 'night' ? 'day' : 'night';
      } else if (prev !== autoTheme) {
        next = autoTheme;
      } else {
        next = 'auto';
      }
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const resetToAuto = useCallback(() => {
    setPreference('auto');
  }, [setPreference]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      theme,
      isNight,
      dayPeriod,
      periodLabel,
      setPreference,
      toggleDayNight,
      cyclePreference,
      resetToAuto,
    }),
    [preference, theme, isNight, dayPeriod, periodLabel, setPreference, toggleDayNight, cyclePreference, resetToAuto]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    // Graceful fallback if rendered outside ThemeProvider (e.g., isolated unit test or external harness)
    const hour = new Date().getHours();
    const fallbackTheme = resolveThemeForHour('auto', hour);
    const fallbackPeriod = getDayPeriodForHour(hour);
    return {
      preference: 'auto',
      theme: fallbackTheme,
      isNight: fallbackTheme === 'night',
      dayPeriod: fallbackPeriod,
      periodLabel: getPeriodLabel(fallbackTheme, fallbackPeriod),
      setPreference: () => {},
      toggleDayNight: () => {},
      cyclePreference: () => {},
      resetToAuto: () => {},
    };
  }
  return ctx;
}
