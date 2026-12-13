import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

export function Footer() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <footer className="w-full border-t border-border bg-surface text-foreground">
      <div className="mx-auto max-w-7xl px-6 py-12 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center">
              <NiroLogo size="lg" />
            </Link>
            <p className="text-sm leading-relaxed text-muted">
              {t("educationGroupSubtitle")}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                {t("becomeStudent")}
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-elevated px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
              >
                {t("stayTuned")}
              </Link>
            </div>
          </div>

          {/* Platform */}
          <div className="space-y-3">
            <h5 className="text-sm font-semibold uppercase tracking-wider text-foreground">
              {t("platform")}
            </h5>
            <ul className="flex flex-col gap-2 text-sm text-muted">
              <li>
                <Link to="/" className="transition-colors hover:text-primary">
                  {t("home")}
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition-colors hover:text-primary">
                  {t("about")}
                </Link>
              </li>
              <li>
                <Link to="/our-teachers" className="transition-colors hover:text-primary">
                  {t("teachers")}
                </Link>
              </li>
              <li>
                <Link to="/program" className="transition-colors hover:text-primary">
                  {t("program")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Branches */}
          <div className="space-y-3">
            <h5 className="text-sm font-semibold uppercase tracking-wider text-foreground">
              {t("programs")}
            </h5>
            <ul className="flex flex-col gap-2 text-sm text-muted">
              <li>
                <Link to="/school" className="transition-colors hover:text-primary">
                  {t("school")}
                </Link>
              </li>
              <li>
                <Link to="/academy" className="transition-colors hover:text-primary">
                  Niro Academy
                </Link>
              </li>
              <li>
                <Link to="/profession" className="transition-colors hover:text-primary">
                  Niro Profession
                </Link>
              </li>
              <li>
                <Link to="/dawarat" className="transition-colors hover:text-primary">
                  {t("dawarat")}
                </Link>
              </li>
              <li>
                <Link to="/library" className="transition-colors hover:text-primary">
                  {t("library")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Support */}
          <div className="space-y-3">
            <h5 className="text-sm font-semibold uppercase tracking-wider text-foreground">
              {t("contact")}
            </h5>
            <ul className="flex flex-col gap-2.5 text-sm text-muted">
              <li>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 transition-colors hover:text-primary"
                >
                  <i className="fa-solid fa-envelope text-xs text-primary" />
                  <span>{t("contactForm")}</span>
                </Link>
              </li>
              <li className="inline-flex items-center gap-2">
                <i className="fa-solid fa-phone text-xs text-primary" />
                <span>{t("phoneNumber")}</span>
              </li>
              <li className="inline-flex items-center gap-2">
                <i className="fa-solid fa-location-dot text-xs text-primary" />
                <span>{t("address")}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
          <p className="text-center text-xs font-medium text-muted sm:text-start">
            © {year} Niro Education. All rights reserved.
          </p>
          <div className="flex items-center gap-2">
            <Link
              to="/about"
              aria-label={t("about")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted transition-colors hover:text-primary"
            >
              <i className="fa-solid fa-circle-info text-sm" />
            </Link>
            <Link
              to="/library"
              aria-label={t("library")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted transition-colors hover:text-primary"
            >
              <i className="fa-solid fa-book-open text-sm" />
            </Link>
            <Link
              to="/dawarat"
              aria-label={t("dawarat")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted transition-colors hover:text-primary"
            >
              <i className="fa-solid fa-graduation-cap text-sm" />
            </Link>
            <Link
              to="/contact"
              aria-label={t("contact")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted transition-colors hover:text-primary"
            >
              <i className="fa-solid fa-phone text-sm" />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
