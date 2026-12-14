import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { directorAvatar } from "@/assets/images";
import { SafeImage } from "@/Components/UI/Primitives";

export function NiroTeachers() {
  const { t } = useTranslation();

  return (
    <section className="w-full border-b border-border bg-surface py-12 sm:py-14">
      <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-5 lg:col-span-7">
          <p className="text-xs font-medium text-primary">
            Verified instructors across every Niro department
          </p>
          <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
            {t("teachersTitle")}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted">
            {t("teachersSubtitle")}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/program"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-5 py-2.5 text-sm font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>View weekly schedule</span>
              <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-lg border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium leading-none text-foreground shadow-2xs transition-colors hover:border-border-strong hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("becomeStudent")}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full overflow-hidden rounded-xl border border-border bg-surface-elevated">
            <SafeImage
              src={directorAvatar}
              alt="Niro academic faculty leadership"
              className="h-full max-h-[340px] w-full object-cover object-top"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
