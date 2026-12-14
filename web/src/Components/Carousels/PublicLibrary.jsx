import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import { libraryBooks } from "@/assets/images";
import { SafeImage } from "@/Components/UI/Primitives";

export function PublicLibrary() {
  const { t } = useTranslation();

  return (
    <section className="w-full border-b border-border bg-surface py-12 sm:py-14">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-muted">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>Institutional bookstore for textbooks and study kits</span>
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
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-5 text-sm font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>View cart and checkout</span>
              <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </Link>
            <Link
              to="/program"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-surface-elevated px-4 text-sm font-medium leading-none text-foreground shadow-2xs transition-colors hover:border-border-strong hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Browse programs
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-xl border border-border bg-canvas shadow-2xs">
            <SafeImage
              src={libraryBooks}
              alt="Niro Academic Library and Bookstore"
              className="h-full max-h-[340px] w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
