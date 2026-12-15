import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export function FooterSmall() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <footer className="no-print mt-10 w-full border-t border-md-outline-variant pt-5 pb-2 text-xs text-muted">
      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <p className="text-center sm:text-start">
          <span className="font-mono-num">© {year}</span> Niro — {t("niroSlogan")}
        </p>
        <nav aria-label={t("footerNavigation")}>
          <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-medium">
            <li>
              <Link
                to="/about"
                className="rounded-full transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("about")}
              </Link>
            </li>
            <li>
              <Link
                to="/program"
                className="rounded-full transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("program")}
              </Link>
            </li>
            <li>
              <Link
                to="/library"
                className="rounded-full transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("library")}
              </Link>
            </li>
            <li>
              <Link
                to="/contact"
                className="rounded-full transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("contact")}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}

export default FooterSmall;
