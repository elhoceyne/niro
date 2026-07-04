import { useEffect, useState } from "react";

function getTheme() {
  if (localStorage.theme === "dark") return "dark";
  if (localStorage.theme === "light") return "light";

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function ThemeSwitcher() {
  const [theme, setTheme] = useState(getTheme);
  const toggleTheme = () => {
    if (theme === "dark") {
      localStorage.theme = "light";
    } else {
      localStorage.theme = "dark";
    }

    const dark = localStorage.theme === "dark";

    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    setTheme(dark ? "dark" : "light");
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      className="inline-flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-200 active:scale-95"
    >
      {theme === "dark" ? (
        <i className="fa-solid fa-xl text-white fa-sun" />
      ) : (
        <i className="fa-solid fa-xl text-white fa-moon" />
      )}
    </button>
  );
}