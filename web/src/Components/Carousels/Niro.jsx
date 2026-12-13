import React from "react";
import { Link } from "react-router-dom";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

export function Niro({ t }) {
  return (
    <div className="grid w-full items-center gap-8 py-8 lg:grid-cols-12 lg:py-12">
      <div className="space-y-6 text-white lg:col-span-6">
        <NiroLogo variant="white" size="md" subBrand="Education Platform" />
        <div className="space-y-3">
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            {t("educationGroupTitle")}
          </h1>
          <p className="text-lg font-medium text-sky-200">
            {t("educationGroupSubtitle")}
          </p>
          <p className="max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
            {t("educationGroupText")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/register"
            className="inline-flex items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#0b1f3a] shadow-sm transition-colors hover:bg-slate-100"
          >
            {t("getStartedButton")}
          </Link>
          <Link
            to="/program"
            className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            {t("getItNowButton")}
          </Link>
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-2 shadow-2xl">
          <div className="flex aspect-16/10 w-full flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/10 via-blue-500/15 to-amber-400/10 p-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-sky-200">
              <i className="fa-solid fa-building-columns text-xl" />
            </span>
            <span className="text-sm font-medium text-slate-200">
              Niro Education Platform Showcase
            </span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-slate-950/60 px-4 py-3 text-xs text-slate-200">
            <div>
              <span className="block font-semibold text-white">School</span>
              <span className="text-slate-300">Academic support</span>
            </div>
            <div>
              <span className="block font-semibold text-white">Academy</span>
              <span className="text-slate-300">Language tracks</span>
            </div>
            <div>
              <span className="block font-semibold text-white">Profession</span>
              <span className="text-slate-300">Applied skills</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
