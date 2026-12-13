import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { amphiWorkshop } from "@/assets/images";
import { SafeImage } from "@/Components/UI/Primitives";

export function NiroProfession({ t }) {
  return (
    <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
      <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
        <div className="text-xs font-medium text-muted">
          {t("branchProfessionTitle")} · {t("branchProfessionLead")}
        </div>
        <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
          {t("professionalInstituteTitle")}
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted">
          {t("professionalInstituteSubtitle")}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/register/profession"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
          >
            <span>{t("getStartedButton")}</span>
            <ArrowRight className="h-4 w-4 rtl:rotate-180" />
          </Link>
          <Link
            to="/dawarat"
            className="inline-flex items-center justify-center rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
          >
            {t("dawarat")}
          </Link>
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="overflow-hidden rounded-lg border border-border bg-canvas">
          <SafeImage
            src={amphiWorkshop}
            alt="Niro Profession Applied Workshops"
            className="h-full min-h-[280px] w-full object-cover sm:min-h-[360px]"
          />
        </div>
      </div>
    </div>
  );
}
