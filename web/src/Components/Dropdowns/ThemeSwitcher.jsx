import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";
import { ActionButton } from "@/Components/Resilience";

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
    <ActionButton
      type="button"
      variant="secondary"
      size={showLabel ? "sm" : "icon"}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`rounded-lg ${showLabel ? "px-2.5" : ""} ${className}`}
    >
      {theme === "dark" ? (
        <Sun className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
      )}
      {showLabel ? (
        <span className="hidden sm:inline">{label}</span>
      ) : null}
    </ActionButton>
  );
}

export default ThemeSwitcher;
