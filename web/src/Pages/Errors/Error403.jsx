import React from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";

export function Error403() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />
      <main className="flex flex-1 items-center justify-center px-6 py-16 sm:px-8">
        <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-warning/25 bg-warning/10 px-4 py-1.5 text-xs font-bold tracking-wider text-warning uppercase">
            <i className="fa-solid fa-shield-halved" />
            <span>Error 403</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("error403Title")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            {t("error403Text")}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <i className="fa-solid fa-house text-xs" />
              <span>Go Home</span>
            </Link>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-elevated px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <i className="fa-solid fa-arrow-left text-xs rtl:rotate-180" />
              <span>Go Back</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-muted transition-colors hover:text-foreground"
            >
              <i className="fa-solid fa-rotate-right text-xs" />
              <span>Try Again</span>
            </button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default Error403;
