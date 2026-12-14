import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Mail, MapPin, Phone } from "lucide-react";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { BrandKitModal, NIRO_SLOGAN } from "@/Components/Brand/NiroBrand";
import { ActionButton } from "@/Components/Resilience";
import { Translate } from "@/Components/Translate";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";

export function Footer() {
  const { t, i18n } = useTranslation();
  const [brandKitOpen, setBrandKitOpen] = useState(false);
  const year = new Date().getFullYear();
  const isAr = i18n.language === "ar";

  return (
    <>
      <footer className="w-full border-t border-border bg-surface text-foreground">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
            {/* Brand */}
            <div className="space-y-4">
              <Link
                to="/"
                className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <NiroLogo size="md" showIcon />
              </Link>
              <p className="text-xs font-semibold text-primary">
                {isAr ? NIRO_SLOGAN.ar : NIRO_SLOGAN.en}
              </p>
              <p className="text-xs leading-relaxed text-muted">
                {t("educationGroupSubtitle")}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  to="/register"
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3.5 text-xs font-medium leading-none text-on-primary transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {t("becomeStudent")}
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-surface-elevated/80 px-3.5 text-xs font-medium leading-none text-foreground transition-colors hover:border-border-strong hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {t("stayTuned")}
                </Link>
              </div>
            </div>

            {/* Platform */}
            <div className="space-y-3">
              <h2 className="text-xs font-semibold text-foreground">
                {t("platform")}
              </h2>
              <ul className="flex flex-col gap-2 text-xs text-muted">
                <li>
                  <Link
                    to="/"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("home")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/about"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("about")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/our-teachers"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("teachers")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/program"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("program")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Branches */}
            <div className="space-y-3">
              <h2 className="text-xs font-semibold text-foreground">
                {t("programs")}
              </h2>
              <ul className="flex flex-col gap-2 text-xs text-muted">
                <li>
                  <Link
                    to="/school"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("branchSchoolTitle")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/academy"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("branchAcademyTitle")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/profession"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("branchProfessionTitle")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/dawarat"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("branchDawaratTitle")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/library"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("branchLibraryTitle")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div className="space-y-3">
              <h2 className="text-xs font-semibold text-foreground">
                {t("contact")}
              </h2>
              <ul className="flex flex-col gap-2.5 text-xs text-muted">
                <li>
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-2 rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{t("contactForm")}</span>
                  </Link>
                </li>
                <li className="font-mono-num inline-flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{t("phoneNumber")}</span>
                </li>
                <li className="inline-flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{t("address")}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Quiet Footer Strip matching NiroLandingPage.tsx */}
          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted sm:flex-row">
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              <NiroLogo size="sm" variant="primary" />
              <span className="text-border-strong" aria-hidden="true">·</span>
              <span>{isAr ? NIRO_SLOGAN.ar : NIRO_SLOGAN.en}</span>
              <span className="text-border-strong" aria-hidden="true">·</span>
              <span className="font-mono-num">© {year} niro.kodotiq.com</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setBrandKitOpen(true)}
                className="rounded-lg px-2.5 text-primary"
              >
                {t("brandKitButton")}
              </ActionButton>
              <Translate />
              <ThemeSwitcher showLabel />
            </div>
          </div>
        </div>
      </footer>

      <BrandKitModal open={brandKitOpen} onClose={() => setBrandKitOpen(false)} />
    </>
  );
}

export default Footer;
