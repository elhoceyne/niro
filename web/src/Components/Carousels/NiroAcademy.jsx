import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { languageLab } from "@/assets/images";
import { SafeImage } from "@/Components/UI/Primitives";

export function NiroAcademy({ t: tProp }) {
  const { t: i18nT } = useTranslation();
  const t = tProp || i18nT;

  return (
    <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
      <div className="flex flex-col justify-center space-y-5 text-start lg:col-span-6">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs font-medium text-muted">
          <span>{t("branchAcademyTitle")}</span>
          <span className="text-border-strong" aria-hidden="true">·</span>
          <span className="text-foreground">{t("branchAcademyLead")}</span>
        </div>
        <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
          {t("educationCenterTitle")}
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted">
          {t("educationCenterSubtitle")}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/register/academy"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-primary bg-primary px-5 py-2.5 text-sm font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>{t("getStartedButton")}</span>
            <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </Link>
          <Link
            to="/our-teachers"
            className="inline-flex items-center justify-center rounded-lg border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium leading-none text-foreground shadow-2xs transition-colors hover:border-border-strong hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t("teachers")}
          </Link>
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="h-full overflow-hidden rounded-xl border border-border bg-canvas shadow-2xs">
          <SafeImage
            src={languageLab}
            alt="Niro Academy Language Studio"
            className="h-full min-h-[280px] w-full object-cover sm:min-h-[360px]"
          />
        </div>
      </div>
    </div>
  );
}
