import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Mail, MapPin, Phone } from "lucide-react";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { SafeImage } from "@/Components/UI/Primitives";
import { campusHero } from "@/assets/images";

export function NiroLocation() {
  const { t } = useTranslation();

  return (
    <div className="flex h-full flex-col justify-between gap-6 rounded-lg border border-border bg-surface p-6">
      <div className="space-y-4">
        <NiroLogo size="md" subBrand="Campus & Admissions" />
        <h2 className="font-display text-lg font-bold text-foreground">
          Visit or reach our admissions desk
        </h2>
        <p className="text-xs leading-relaxed text-muted">
          Questions about course placement, Dawarat seat reservations, or parent portal access? Reach our admissions desk directly or stop by during campus hours.
        </p>

        <div className="space-y-3 border-t border-border pt-4 text-xs">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-canvas text-primary">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <p className="font-semibold text-foreground">{t("address")}</p>
              <p className="text-[11px] text-muted">Niro Main Campus — Student Services &amp; Admissions</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-canvas text-primary">
              <Phone className="h-4 w-4" />
            </span>
            <div>
              <p className="font-mono-num font-semibold text-foreground">{t("phoneNumber")}</p>
              <p className="text-[11px] text-muted">Saturday – Thursday, 08:30 – 18:00</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-canvas text-primary">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <p className="font-semibold text-foreground">
                {import.meta.env.VITE_EMAIL || "contact@niro.edu"}
              </p>
              <p className="text-[11px] text-muted">Direct response within one business day</p>
            </div>
          </div>
        </div>
      </div>

      {/* Campus Architectural Card */}
      <div className="overflow-hidden rounded-lg border border-border bg-canvas">
        <div className="relative h-40">
          <SafeImage
            src={campusHero}
            alt="Niro Campus Central"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 text-white">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-sm bg-white/15 px-2 py-0.5 text-[10px] font-medium backdrop-blur-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Open for registrations
              </span>
              <p className="font-display mt-1 text-sm font-semibold">Niro Campus Central</p>
              <p className="text-[11px] text-slate-300">
                School · Academy · Profession · Library · Dawarat
              </p>
            </div>
            <Link
              to="/register"
              className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              Enroll
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
