import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Award, Headphones, MessageSquare } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroAcademy } from "@/Components/Carousels/NiroAcademy";
import { SafeBoundary } from "@/Components/Resilience";

export function Academy() {
  const { t } = useTranslation();
  const tracks = useMemo(
    () => [
      {
        icon: MessageSquare,
        title: t("academyTrack1Title"),
        description: t("academyTrack1Desc"),
      },
      {
        icon: Award,
        title: t("academyTrack2Title"),
        description: t("academyTrack2Desc"),
      },
      {
        icon: Headphones,
        title: t("academyTrack3Title"),
        description: t("academyTrack3Desc"),
      },
    ],
    [t]
  );

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-md-outline-variant bg-md-surface-low py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SafeBoundary title={t("showcaseUnavailable")}>
            <NiroAcademy t={t} />
          </SafeBoundary>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-14 sm:px-6">
        <div className="max-w-2xl space-y-2 text-start">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("academyPageTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            {t("academyPageSub")}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {tracks.map((track) => {
            const Icon = track.icon;
            return (
              <div
                key={track.title}
                className="flex flex-col rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 text-start"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container text-md-on-primary-container leading-none">
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                  {track.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {track.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[28px] border border-md-outline-variant bg-md-surface-low p-6 sm:p-8">
          <div className="space-y-1.5 text-start">
            <h3 className="font-display text-lg font-bold text-foreground">
              {t("academyCtaTitle")}
            </h3>
            <p className="text-sm text-muted">
              {t("academyCtaSub")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/our-teachers"
              className="inline-flex h-10 items-center justify-center rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-4 text-xs font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("meetEducators")}
            </Link>
            <Link
              to="/register/academy"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>{t("enrollAcademy")}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
