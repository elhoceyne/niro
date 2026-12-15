import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Sparkles, Lock } from "lucide-react";

export function ELearnPlanGateBanner({ school }) {
  const { t } = useTranslation();

  return (
    <div
      data-label="elearn-plan-gate-banner"
      className="flex flex-col justify-between gap-4 rounded-[28px] border border-md-outline-variant bg-md-primary-container/35 p-6 text-foreground sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-4">
        <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-foreground">
            {t("elearnPlanRequiredTitle", { defaultValue: "Activate the E-Learn Plan for this School" })}
          </h2>
          <p className="max-w-2xl text-sm text-muted">
            {t("elearnPlanRequiredDesc", {
              school: school?.name || t("school", { defaultValue: "this school" }),
              defaultValue:
                "Real-Time Whiteboards, WebRTC Video Conferencing, and Step-by-Step Courses with student progress tracking require the E-Learn or Enterprise plan.",
            })}
          </p>
        </div>
      </div>

      <Link
        to="/saas/schools"
        data-label="elearn-upgrade-link"
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-xs font-semibold text-on-primary transition-[border-radius,background-color] hover:bg-primary-hover active:rounded-xl"
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t("elearnActivatePlanCta", { defaultValue: "Manage School Plan" })}</span>
      </Link>
    </div>
  );
}

export default ELearnPlanGateBanner;
