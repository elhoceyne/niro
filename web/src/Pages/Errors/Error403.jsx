import React from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Home, RotateCw, ShieldAlert } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton } from "@/Components/Resilience";

export function Error403() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />
      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
        <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-8 text-center shadow-2xs sm:p-10">
          <div className="font-mono-num mx-auto mb-5 inline-flex items-center gap-2 rounded-md border border-warning/25 bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Error 403</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("error403Title")}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted">
            {t("error403Text")}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-3.5 text-xs font-medium leading-none whitespace-nowrap text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("goHome")}</span>
            </Link>
            <ActionButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              <span>{t("goBack")}</span>
            </ActionButton>
            <ActionButton
              type="button"
              variant="outline"
              size="md"
              onClick={() => window.location.reload()}
            >
              <RotateCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("tryAgain")}</span>
            </ActionButton>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default Error403;
