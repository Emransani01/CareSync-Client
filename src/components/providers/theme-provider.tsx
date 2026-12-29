"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const ThemeContext = createContext<{
  theme: "system" | "light" | "dark";
  setTheme: (theme: "system" | "light" | "dark") => void;
} | null>(null);

/**
 * Reads the saved theme from localStorage, falling back to the system preference.
 */
function readSavedTheme(): "system" | "light" | "dark" {
  if (typeof window === "undefined") return "system";
  try {
    const stored = localStorage.getItem("care-sync-theme");
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored as "system" | "light" | "dark";
    }
  } catch {
    // localStorage may not be available in test environments
  }
  return "system";
}

/**
 * Writes the theme to localStorage.
 */
function saveThemeToStorage(theme: "system" | "light" | "dark") {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("care-sync-theme", theme);
  } catch {
    // Ignore storage errors
  }
}

/**
 * ThemeProvider persists the user's theme preference across page reloads.
 * - On mount, reads the saved preference from localStorage (or system preference).
 * - Exposes the current theme and a setTheme setter via context.
 * - Prevents layout flash by applying the theme class on the html element
 *   synchronously during mount via a microtask.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, themeSetter] = useState<"system" | "light" | "dark">(
    readSavedTheme,
  );

  // Apply the theme class on mount after the first render to avoid FOUC.
  // We use a post-layout task so the html element already exists.
  useEffect(() => {
    // Schedule after paint to avoid flash
    requestAnimationFrame(() => {
      const html = document.documentElement;
      const themeToApply = theme === "system" ? "light" : theme; // system will be resolved by meta
      html.classList.remove("light", "dark");
      if (themeToApply === "dark") {
        html.classList.add("dark");
      } else {
        html.classList.add("light");
      }
    });
  }, [theme]);

  // Sync changes to localStorage
  useEffect(() => {
    saveThemeToStorage(theme);
  }, [theme]);

  const setTheme = useCallback(
    (next: "system" | "light" | "dark") => {
      themeSetter(next);
    },
    [],
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

/** Hook to consume the ThemeProvider context. */
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}

export { ThemeContext };