import React from "react";
import { Link } from "react-router-dom";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

export function NiroAcademy({ t }) {
  return (
    <div className="grid w-full items-center gap-8 py-8 lg:grid-cols-12 lg:py-12">
      <div className="space-y-6 text-white lg:col-span-6">
        <NiroLogo variant="white" size="md" subBrand="Academy" />
        <div className="space-y-3">
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            {t("educationCenterTitle")}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-slate-200">
            {t("educationCenterSubtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to="/register/academy"
            className="inline-flex items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#0b1f3a] shadow-sm transition-colors hover:bg-slate-100"
          >
            {t("getStartedButton")}
          </Link>
          <Link
            to="/our-teachers"
            className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            {t("teachers")}
          </Link>
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-2 shadow-2xl">
          <div className="flex aspect-16/10 w-full flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/10 via-cyan-500/15 to-indigo-400/10 p-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-cyan-200">
              <i className="fa-solid fa-language text-xl" />
            </span>
            <span className="text-sm font-medium text-slate-200">
              Niro Academy Language Studios
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
