import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { Translate } from "@/Components/Translate";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";
import { campusHero } from "@/assets/images";

export function AuthLayout({
  title,
  subtitle,
  branchLabel = "",
  children,
}) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <div className="grid flex-1 lg:grid-cols-12">
        {/* Editorial Campus Photography Panel */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-10 text-white lg:col-span-5 lg:flex xl:p-12">
          <img
            src={campusHero}
            alt="Niro Campus"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-slate-950/60"
          />

          <div className="relative z-10 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-white"
            >
              <NiroLogo variant="white" size="md" subBrand={t("educationGroupTitle")} />
            </Link>
          </div>

          <div className="relative z-10 my-auto max-w-md space-y-5 py-12">
            {branchLabel ? (
              <span className="inline-flex items-center gap-2 rounded-sm border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                {branchLabel}
              </span>
            ) : null}
            <h2 className="font-display text-3xl font-bold leading-[1.15] tracking-tight text-white">
              {t("niroSlogan")}
            </h2>
            <p className="text-sm leading-relaxed text-slate-200">
              {t("educationGroupText")}
            </p>
            <div className="grid grid-cols-2 gap-4 border-t border-white/15 pt-5 text-xs">
              <div>
                <p className="font-semibold text-white">{t("authBranchesLabel")}</p>
                <p className="mt-1 text-slate-300">
                  {t("authBranchesDesc")}
                </p>
              </div>
              <div>
                <p className="font-semibold text-white">{t("authSyncLabel")}</p>
                <p className="mt-1 text-slate-300">
                  {t("authSyncDesc")}
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-5 text-xs text-slate-300">
            <span>{t("authCampusAccess")}</span>
            <Link to="/contact" className="font-medium text-white underline-offset-4 hover:underline">
              {t("contact")}
            </Link>
          </div>
        </aside>

        {/* Main Auth Surface */}
        <main className="flex flex-col justify-between px-4 py-6 sm:px-8 lg:col-span-7 lg:px-12 lg:py-8">
          <header className="mx-auto flex w-full max-w-lg items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                <span>{t("home")}</span>
              </Link>
              <Link to="/" className="lg:hidden">
                <NiroLogo size="sm" />
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <Translate />
              <ThemeSwitcher />
            </div>
          </header>

          <div className="mx-auto my-8 w-full max-w-lg">
            <div className="rounded-lg border border-border bg-surface p-6 sm:p-8">
              {title || subtitle ? (
                <div className="mb-6 space-y-1">
                  {title ? (
                    <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                      {title}
                    </h1>
                  ) : null}
                  {subtitle ? (
                    <p className="text-xs leading-relaxed text-muted">{subtitle}</p>
                  ) : null}
                </div>
              ) : null}
              {children}
            </div>
          </div>

          <div className="mx-auto w-full max-w-lg text-center text-xs text-muted">
            <Link to="/program" className="hover:text-foreground hover:underline">
              {t("program")}
            </Link>
            <span className="mx-2 text-border">·</span>
            <Link to="/dawarat" className="hover:text-foreground hover:underline">
              {t("dawarat")}
            </Link>
            <span className="mx-2 text-border">·</span>
            <Link to="/library" className="hover:text-foreground hover:underline">
              {t("library")}
            </Link>
          </div>
        </main>
      </div>
      <FooterSmallDark />
    </div>
  );
}

export default AuthLayout;
