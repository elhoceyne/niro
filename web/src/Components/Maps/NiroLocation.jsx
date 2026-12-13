import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

export function NiroLocation() {
  const { t } = useTranslation();

  return (
    <div className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
      <div className="space-y-4">
        <NiroLogo size="md" subBrand="Campus & Admissions" />
        <h2 className="font-display text-xl font-bold text-foreground">
          Visit or reach our team
        </h2>
        <p className="text-sm leading-relaxed text-muted">
          Questions about course placement, Dawarat seat reservations, or parent portal access? Reach our admissions desk directly or stop by during campus hours.
        </p>

        <div className="space-y-3 border-t border-border pt-4 text-sm">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <i className="fa-solid fa-location-dot" />
            </span>
            <div>
              <p className="font-semibold text-foreground">{t("address")}</p>
              <p className="text-xs text-muted">Niro Main Campus — Student Services & Admissions</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <i className="fa-solid fa-phone" />
            </span>
            <div>
              <p className="font-semibold text-foreground">{t("phoneNumber")}</p>
              <p className="text-xs text-muted">Saturday – Thursday, 08:30 – 18:00</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <i className="fa-solid fa-envelope" />
            </span>
            <div>
              <p className="font-semibold text-foreground">
                {import.meta.env.VITE_EMAIL || "contact@niro.edu"}
              </p>
              <p className="text-xs text-muted">Direct response within one business day</p>
            </div>
          </div>
        </div>
      </div>

      {/* Architectural campus map card */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface-elevated">
        <div className="relative flex h-44 flex-col justify-between bg-[#0b1f3a] p-5 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />
          <div className="relative z-10 flex items-center justify-between text-xs text-slate-200">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 font-medium text-white">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Open for registrations
            </span>
            <span>5 Learning Branches</span>
          </div>
          <div className="relative z-10 flex items-end justify-between gap-4">
            <div>
              <p className="font-display text-base font-semibold text-white">
                Niro Campus Central
              </p>
              <p className="text-xs text-slate-300">
                School • Academy • Profession • Library • Dawarat
              </p>
            </div>
            <Link
              to="/register"
              className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#0b1f3a] transition-colors hover:bg-slate-100"
            >
              Enroll online
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NiroLocation;
