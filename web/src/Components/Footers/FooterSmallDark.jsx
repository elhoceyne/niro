import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

export function FooterSmallDark() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-20 w-full border-t border-border bg-surface text-muted">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/" className="inline-flex items-center">
            <NiroLogo size="sm" />
          </Link>
          <span className="font-mono-num text-xs text-muted">© {year}</span>
        </div>

        <ul className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium">
          <li>
            <Link to="/" className="transition-colors hover:text-foreground">
              {t("home")}
            </Link>
          </li>
          <li>
            <Link to="/about" className="transition-colors hover:text-foreground">
              {t("about")}
            </Link>
          </li>
          <li>
            <Link to="/library" className="transition-colors hover:text-foreground">
              {t("library")}
            </Link>
          </li>
          <li>
            <Link to="/dawarat" className="transition-colors hover:text-foreground">
              {t("dawarat")}
            </Link>
          </li>
          <li>
            <Link to="/contact" className="transition-colors hover:text-foreground">
              {t("contact")}
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}

export default FooterSmallDark;
