import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ResolvedTheme, ThemePreference } from '@shared/domain';

const THEME_STORAGE_KEY = 'pdf-studio:theme';

export interface IThemeContextValue {
  readonly preference: ThemePreference;
  readonly resolvedTheme: ResolvedTheme;
  readonly setTheme: (preference: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<IThemeContextValue | null>(null);

function getSystemResolvedTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') {
    return 'system';
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
  } catch {
    // Ignore storage access failures in restricted environments.
  }
  return 'system';
}

function resolvePreference(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? getSystemResolvedTheme() : preference;
}

export interface IThemeProviderProps {
  readonly children: ReactNode;
  readonly defaultPreference?: ThemePreference;
}

/**
 * Synchronizes Light / Dark / System theme across <html>[data-theme],
 * Electron nativeTheme IPC, and persistent settings.
 */
export function ThemeProvider({
  children,
  defaultPreference,
}: IThemeProviderProps): JSX.Element {
  const [preference, setPreference] = useState<ThemePreference>(
    () => defaultPreference ?? readStoredPreference(),
  );
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolvePreference(defaultPreference ?? readStoredPreference()),
  );

  // Apply data-theme attribute to <html> whenever resolvedTheme changes.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

  // Hydrate from Electron main process if available, and subscribe to OS updates.
  useEffect(() => {
    let active = true;
    const bridge = window.pdfStudio?.theme;

    if (bridge) {
      void bridge.get().then((result) => {
        if (!active || !result.ok) {
          return;
        }
        setPreference(result.value.preference);
        setResolvedTheme(result.value.resolvedTheme);
        try {
          window.localStorage.setItem(THEME_STORAGE_KEY, result.value.preference);
        } catch {
          // Ignore storage error.
        }
      });

      const unsubscribe = bridge.onChanged((nextState) => {
        if (!active) {
          return;
        }
        setPreference(nextState.preference);
        setResolvedTheme(nextState.resolvedTheme);
      });

      return () => {
        active = false;
        unsubscribe();
      };
    }

    if (typeof window.matchMedia !== 'function') {
      return () => {
        active = false;
      };
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (): void => {
      if (preference === 'system') {
        setResolvedTheme(mediaQuery.matches ? 'dark' : 'light');
      }
    };

    mediaQuery.addEventListener('change', handleMediaChange);
    return () => {
      active = false;
      mediaQuery.removeEventListener('change', handleMediaChange);
    };
  }, [preference]);

  const setTheme = useCallback(async (nextPreference: ThemePreference): Promise<void> => {
    setPreference(nextPreference);
    setResolvedTheme(resolvePreference(nextPreference));

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextPreference);
    } catch {
      // Ignore storage error.
    }

    const bridge = window.pdfStudio?.theme;
    if (bridge) {
      const result = await bridge.set(nextPreference);
      if (result.ok) {
        setPreference(result.value.preference);
        setResolvedTheme(result.value.resolvedTheme);
      }
    }
  }, []);

  const value = useMemo<IThemeContextValue>(
    () => ({
      preference,
      resolvedTheme,
      setTheme,
    }),
    [preference, resolvedTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): IThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider.');
  }
  return ctx;
}
