import React from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Home, RotateCw, ServerCrash } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton } from "@/Components/Resilience";

export function Error500() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />
      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
        <div className="w-full max-w-lg rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-8 text-center sm:p-10">
          <div className="font-mono-num mx-auto mb-5 inline-flex items-center justify-center gap-2 rounded-full border border-danger/25 bg-danger/10 px-3.5 py-1 text-xs font-semibold leading-none text-danger">
            <ServerCrash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t("error500Badge")}</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("error500Title")}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted">
            {t("error500Text")}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <ActionButton
              type="button"
              variant="primary"
              size="md"
              dataLabel="error-try-again"
              onClick={() => window.location.reload()}
            >
              <RotateCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("tryAgain")}</span>
            </ActionButton>
            <Link
              to="/"
              data-label="error-go-home"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-4 text-xs font-medium leading-none whitespace-nowrap text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("goHome")}</span>
            </Link>
            <ActionButton
              type="button"
              variant="outline"
              size="md"
              dataLabel="error-go-back"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              <span>{t("goBack")}</span>
            </ActionButton>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default Error500;
