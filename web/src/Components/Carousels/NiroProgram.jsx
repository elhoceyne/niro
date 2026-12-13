import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { campusHero } from "@/assets/images";
import { SafeImage } from "@/Components/UI/Primitives";

export function NiroProgram() {
  const { t } = useTranslation();

  return (
    <section className="w-full border-b border-border bg-surface py-12 sm:py-14">
      <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
        <div className="flex flex-col justify-center space-y-5 lg:col-span-7">
          <div className="text-xs font-medium text-muted">
            Weekly Timetable · Open Cohorts &amp; Monthly Tuition
          </div>
          <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
            {t("programTitle")}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted">
            {t("programSubtitle")}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/our-teachers"
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              <span>Browse Educators</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
            <Link
              to="/dawarat"
              className="inline-flex items-center justify-center rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              Explore Dawarat
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-lg border border-border bg-canvas">
            <SafeImage
              src={campusHero}
              alt="Niro Weekly Academic Schedule"
              className="h-full max-h-[320px] w-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
