import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { libraryBooks } from "@/assets/images";
import { SafeImage } from "@/Components/UI/Primitives";

export function PublicLibrary() {
  const { t } = useTranslation();

  return (
    <section className="w-full border-b border-border bg-surface py-12 sm:py-14">
      <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
          <div className="text-xs font-medium text-muted">
            Institutional Bookstore · Textbooks, Annals &amp; Study Kits
          </div>
          <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
            {t("libraryTitle")}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted">
            {t("libraryDetail")}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/library/cart"
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              <span>View Cart &amp; Checkout</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
            <Link
              to="/program"
              className="inline-flex items-center justify-center rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              Browse Programs
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-lg border border-border bg-canvas">
            <SafeImage
              src={libraryBooks}
              alt="Niro Academic Library & Bookstore"
              className="h-full max-h-[340px] w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
