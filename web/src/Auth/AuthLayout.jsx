import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { Translate } from "@/Components/Translate";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";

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
        {/* Architectural Brand Panel */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0b1f3a] p-10 text-white lg:col-span-5 lg:flex xl:p-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
          <div className="relative z-10 flex items-center justify-between">
            <Link to="/" className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-white">
              <NiroLogo variant="white" size="lg" subBrand="Education Platform" />
            </Link>
          </div>

          <div className="relative z-10 my-auto max-w-md space-y-6 py-12">
            {branchLabel ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium text-white">
                <i className="fa-solid fa-layer-group text-amber-400" />
                {branchLabel}
              </span>
            ) : null}
            <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">
              {t("educationGroupTitle")}
            </h2>
            <p className="text-base leading-relaxed text-slate-200">
              {t("educationGroupText")}
            </p>
            <div className="grid grid-cols-2 gap-4 border-t border-white/15 pt-6 text-sm">
              <div>
                <p className="font-semibold text-white">5 Learning Branches</p>
                <p className="mt-1 text-xs text-slate-300">
                  School, Academy, Profession, Library & Dawarat
                </p>
              </div>
              <div>
                <p className="font-semibold text-white">Live Campus Sync</p>
                <p className="mt-1 text-xs text-slate-300">
                  Schedules, attendance, exams & receipts
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-6 text-xs text-slate-300">
            <span>Niro Campus Access</span>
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
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                <i className="fa-solid fa-arrow-left text-xs text-primary rtl:rotate-180" />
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
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
              {(title || subtitle) && (
                <div className="mb-6 space-y-1.5">
                  {title ? (
                    <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                      {title}
                    </h1>
                  ) : null}
                  {subtitle ? (
                    <p className="text-sm leading-relaxed text-muted">{subtitle}</p>
                  ) : null}
                </div>
              )}
              {children}
            </div>
          </div>

          <div className="mx-auto w-full max-w-lg text-center text-xs text-muted">
            <Link to="/program" className="hover:text-foreground hover:underline">
              {t("program")}
            </Link>
            <span className="mx-2 text-border">|</span>
            <Link to="/dawarat" className="hover:text-foreground hover:underline">
              {t("dawarat")}
            </Link>
            <span className="mx-2 text-border">|</span>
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
