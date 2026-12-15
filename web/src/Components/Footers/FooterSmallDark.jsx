import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

export function FooterSmallDark() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-20 w-full border-t border-md-outline-variant bg-md-surface-low text-muted">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <NiroLogo size="sm" />
          </Link>
          <span className="font-mono-num text-xs text-muted">© {year}</span>
        </div>

        <nav aria-label={t("footerNavigation")}>
          <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium">
            <li>
              <Link
                to="/"
                className="rounded-full transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("home")}
              </Link>
            </li>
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
                to="/#niro-plans"
                className="rounded-full transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("navPlans")}
              </Link>
            </li>
            <li>
              <Link
                to="/#niro-proof"
                className="rounded-full transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("navLiveSchools")}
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

export default FooterSmallDark;
