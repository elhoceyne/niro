import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Mail, MapPin, Phone } from "lucide-react";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { BrandKitModal, NIRO_SLOGAN } from "@/Components/Brand/NiroBrand";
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
              <Link to="/" className="inline-flex items-center">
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
                  className="inline-flex items-center rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                >
                  {t("becomeStudent")}
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
                >
                  {t("stayTuned")}
                </Link>
              </div>
            </div>

            {/* Platform */}
            <div className="space-y-3">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t("platform")}
              </h5>
              <ul className="flex flex-col gap-2 text-xs text-muted">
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
                  <Link to="/our-teachers" className="transition-colors hover:text-foreground">
                    {t("teachers")}
                  </Link>
                </li>
                <li>
                  <Link to="/program" className="transition-colors hover:text-foreground">
                    {t("program")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Branches */}
            <div className="space-y-3">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t("programs")}
              </h5>
              <ul className="flex flex-col gap-2 text-xs text-muted">
                <li>
                  <Link to="/school" className="transition-colors hover:text-foreground">
                    {t("branchSchoolTitle")}
                  </Link>
                </li>
                <li>
                  <Link to="/academy" className="transition-colors hover:text-foreground">
                    {t("branchAcademyTitle")}
                  </Link>
                </li>
                <li>
                  <Link to="/profession" className="transition-colors hover:text-foreground">
                    {t("branchProfessionTitle")}
                  </Link>
                </li>
                <li>
                  <Link to="/dawarat" className="transition-colors hover:text-foreground">
                    {t("branchDawaratTitle")}
                  </Link>
                </li>
                <li>
                  <Link to="/library" className="transition-colors hover:text-foreground">
                    {t("branchLibraryTitle")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div className="space-y-3">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t("contact")}
              </h5>
              <ul className="flex flex-col gap-2.5 text-xs text-muted">
                <li>
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-2 transition-colors hover:text-foreground"
                  >
                    <Mail className="h-3.5 w-3.5 text-primary" />
                    <span>{t("contactForm")}</span>
                  </Link>
                </li>
                <li className="font-mono-num inline-flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  <span>{t("phoneNumber")}</span>
                </li>
                <li className="inline-flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{t("address")}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Quiet Footer Strip matching NiroLandingPage.tsx */}
          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted sm:flex-row">
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              <NiroLogo size="sm" variant="primary" />
              <span className="text-border">·</span>
              <span>{isAr ? NIRO_SLOGAN.ar : NIRO_SLOGAN.en}</span>
              <span className="text-border">·</span>
              <span className="font-mono-num">© {year} niro.kodotiq.com</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBrandKitOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-primary whitespace-nowrap transition-colors hover:bg-surface-elevated"
              >
                {t("brandKitButton")}
              </button>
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
