import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowRight, Mail, MapPin, Phone } from "lucide-react";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { SafeImage } from "@/Components/UI/Primitives";
import { campusHero } from "@/assets/images";

export function NiroLocation() {
  const { t } = useTranslation();
  const emailAddress = import.meta.env.VITE_EMAIL || "contact@niro.edu";

  return (
    <div className="flex h-full flex-col justify-between gap-6 rounded-xl border border-border bg-surface p-6 shadow-2xs sm:p-8">
      <div className="space-y-4">
        <NiroLogo size="md" subBrand={t("locationSubBrand")} />
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
            {t("locationHeading")}
          </h2>
          <p className="text-xs leading-relaxed text-muted">
            {t("locationDesc")}
          </p>
        </div>

        <div className="space-y-3.5 border-t border-border pt-5 text-xs">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated leading-none text-primary dark:text-blue-400">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-foreground">{t("address")}</p>
              <p className="mt-0.5 text-xs text-muted">{t("locationAddressSub")}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated leading-none text-primary dark:text-blue-400">
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-mono-num text-start font-semibold text-foreground">
                {t("phoneNumber")}
              </p>
              <p className="mt-0.5 text-xs text-muted">{t("locationHours")}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated leading-none text-primary dark:text-blue-400">
              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-start">
                <a
                  href={`mailto:${emailAddress}`}
                  dir="ltr"
                  className="inline-block rounded-xs font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:hover:text-blue-400"
                >
                  {emailAddress}
                </a>
              </p>
              <p className="mt-0.5 text-xs text-muted">{t("locationEmailSla")}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Campus Architectural Card */}
      <div className="overflow-hidden rounded-xl border border-border bg-canvas">
        <div className="relative h-48">
          <SafeImage
            src={campusHero}
            alt={t("locationCampusName")}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/10" />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-4 text-white">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-slate-950/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>{t("locationOpenBadge")}</span>
              </span>
              <p className="font-display mt-1.5 text-sm font-semibold text-white">
                {t("locationCampusName")}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-200">
                {t("locationBranches")}
              </p>
            </div>
            <Link
              to="/register"
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>{t("locationEnroll")}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
