import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export function FooterSmall() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-10 w-full border-t border-border pt-6 pb-4 text-sm text-muted">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <p className="text-center text-xs font-medium text-muted sm:text-start">
          © {year} Niro Education
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium">
          <li>
            <Link to="/about" className="transition-colors hover:text-foreground">
              {t("about")}
            </Link>
          </li>
          <li>
            <Link to="/program" className="transition-colors hover:text-foreground">
              {t("program")}
            </Link>
          </li>
          <li>
            <Link to="/library" className="transition-colors hover:text-foreground">
              {t("library")}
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

export default FooterSmall;
