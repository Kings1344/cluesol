"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export type ThemeName = "light" | "dark";
const KEY = "cluesol-theme";

const read = (): ThemeName => (typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/** Current theme; re-renders when it changes anywhere on the page. */
export function useTheme(): [ThemeName, (t: ThemeName) => void] {
  const [theme, setThemeState] = useState<ThemeName>("light");
  useEffect(() => {
    setThemeState(read());
    const mo = new MutationObserver(() => setThemeState(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  const setTheme = (t: ThemeName) => {
    if (t === "dark") document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* storage blocked: theme still applies for this visit */
    }
  };
  return [theme, setTheme];
}

/** Reads a theme color variable as a concrete value (for canvas charts). */
export const cssVar = (name: string) => (typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(name).trim());

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className={cn("inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink-700 bg-ink-900 text-ink-300 hover:text-ink-100", className)}
    >
      {dark ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}
