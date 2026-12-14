import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { directorAvatar } from "@/assets/images";
import { SafeImage } from "@/Components/UI/Primitives";

export function NiroTeachers() {
  const { t } = useTranslation();

  return (
    <section className="w-full border-b border-md-outline-variant bg-md-surface-low py-12 sm:py-14">
      <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-5 lg:col-span-7">
          <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
            {t("teachersTitle")}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted">
            {t("teachersSubtitle")}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/program"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-5 text-sm font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>View weekly schedule</span>
              <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </Link>
            <Link
              to="/register"
              className="inline-flex h-10 items-center justify-center rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-5 text-sm font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("becomeStudent")}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full overflow-hidden rounded-[28px] border border-md-outline-variant bg-md-surface-lowest">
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
