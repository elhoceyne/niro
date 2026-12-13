import React from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Home, RotateCw, ShieldAlert } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";

export function Error403() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />
      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
        <div className="w-full max-w-lg rounded-lg border border-border bg-surface p-8 text-center sm:p-10">
          <div className="font-mono-num mx-auto mb-5 inline-flex items-center gap-2 rounded-md border border-warning/25 bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>ERROR 403</span>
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
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              <Home className="h-3.5 w-3.5" />
              <span>{t("goHome")}</span>
            </Link>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{t("goBack")}</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2 text-xs font-medium text-muted transition-colors hover:text-foreground"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>{t("tryAgain")}</span>
            </button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default Error403;
