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
      <footer className="w-full border-t border-md-outline-variant bg-md-surface-low text-foreground">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
            {/* Brand */}
            <div className="space-y-4">
              <Link
                to="/"
                className="inline-flex items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <NiroLogo size="md" />
              </Link>
              <p className="text-sm font-medium text-primary">
                {isAr ? NIRO_SLOGAN.ar : NIRO_SLOGAN.en}
              </p>
              <p className="text-xs leading-relaxed text-muted">
                {t("educationGroupSubtitle")}
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link
                  to="/#niro-contact"
                  className="inline-flex h-9 items-center justify-center rounded-full bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {t("becomeStudent")}
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex h-9 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {t("stayTuned")}
                </Link>
              </div>
            </div>

            {/* Platform Links */}
            <div className="space-y-3">
              <h2 className="text-sm font-medium text-foreground">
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
                    to="/#niro-plans"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("navPlans")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/login"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("login")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* SaaS Capabilities */}
            <div className="space-y-3">
              <h2 className="text-sm font-medium text-foreground">
                {t("navFeatures")}
              </h2>
              <ul className="flex flex-col gap-2 text-xs text-muted">
                <li>
                  <Link
                    to="/#niro-capabilities"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("cap1Title")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/#niro-capabilities"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("cap2Title")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/#niro-capabilities"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("cap3Title")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/#niro-proof"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("navLiveSchools")}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/#niro-contact"
                    className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("locationEnroll")}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div className="space-y-3">
              <h2 className="text-sm font-medium text-foreground">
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

          {/* Quiet Footer Strip matching Material Design 3 */}
          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-md-outline-variant pt-6 text-xs text-muted sm:flex-row">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:justify-start">
              <NiroLogo size="sm" variant="primary" />
              <span>{isAr ? NIRO_SLOGAN.ar : NIRO_SLOGAN.en}</span>
              <span className="font-mono-num">© {year} niro.kodotiq.com</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setBrandKitOpen(true)}
                className="px-3.5"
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
