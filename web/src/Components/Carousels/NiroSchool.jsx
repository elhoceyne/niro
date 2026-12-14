import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { campusHero } from "@/assets/images";
import { SafeImage } from "@/Components/UI/Primitives";

export function NiroSchool({ t }) {
  const { t: i18nT } = useTranslation();
  const translate = t || i18nT;

  return (
    <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
      <div className="flex flex-col justify-center space-y-5 text-start lg:col-span-6">
        <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
          {translate("supportLessonsTitle")}
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted">
          {translate("supportLessonsSubtitle")}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/register/school"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-5 text-sm font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>{translate("getStartedButton")}</span>
            <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </Link>
          <Link
            to="/program"
            className="inline-flex h-10 items-center justify-center rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-5 text-sm font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {translate("program")}
          </Link>
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="h-full overflow-hidden rounded-[28px] border border-md-outline-variant bg-md-surface-lowest">
          <SafeImage
            src={campusHero}
            alt="Niro School academic support campus"
            fallbackTitle={translate("branchSchoolTitle")}
            className="h-full min-h-[280px] w-full object-cover sm:min-h-[360px]"
          />
        </div>
      </div>
    </div>
  );
}
