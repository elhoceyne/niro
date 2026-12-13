import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

function getTheme() {
  if (typeof window === "undefined") return "light";
  if (localStorage.theme === "dark") return "dark";
  if (localStorage.theme === "light") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(nextTheme) {
  const isDark = nextTheme === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.setAttribute("data-theme", nextTheme);
}

import { useTranslation } from "react-i18next";

export function ThemeSwitcher({ className = "", showLabel = false }) {
  const { t } = useTranslation();
  const [theme, setTheme] = useState(getTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onThemeSync = (event) => {
      const next = event?.detail === "dark" ? "dark" : event?.detail === "light" ? "light" : getTheme();
      setTheme(next);
    };
    window.addEventListener("niro-theme-change", onThemeSync);
    window.addEventListener("storage", onThemeSync);
    return () => {
      window.removeEventListener("niro-theme-change", onThemeSync);
      window.removeEventListener("storage", onThemeSync);
    };
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", next);
    applyTheme(next);
    setTheme(next);
    window.dispatchEvent(new CustomEvent("niro-theme-change", { detail: next }));
  };

  const label = theme === "dark" ? t("themeLight") : t("themeDark");

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground whitespace-nowrap transition-colors hover:bg-surface-elevated active:scale-[0.98] ${className}`}
    >
      {theme === "dark" ? (
        <Sun className="h-3.5 w-3.5 text-amber-400" />
      ) : (
        <Moon className="h-3.5 w-3.5 text-muted" />
      )}
      {showLabel ? (
        <span className="hidden sm:inline">{label}</span>
      ) : null}
    </button>
  );
}

export default ThemeSwitcher;
