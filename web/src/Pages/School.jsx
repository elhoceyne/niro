import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, BookOpenCheck, Calculator, Users } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroSchool } from "@/Components/Carousels/NiroSchool";
import { SafeBoundary } from "@/Components/Resilience";

export function School() {
  const { t } = useTranslation();
  const tracks = useMemo(
    () => [
      {
        icon: Calculator,
        title: t("schoolTrack1Title"),
        description: t("schoolTrack1Desc"),
      },
      {
        icon: BookOpenCheck,
        title: t("schoolTrack2Title"),
        description: t("schoolTrack2Desc"),
      },
      {
        icon: Users,
        title: t("schoolTrack3Title"),
        description: t("schoolTrack3Desc"),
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
            <NiroSchool t={t} />
          </SafeBoundary>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-14 sm:px-6">
        <div className="max-w-2xl space-y-2 text-start">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("schoolPageTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-muted sm:text-base">
            {t("schoolPageSub")}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {tracks.map((track) => {
            const Icon = track.icon;
            return (
              <article
                key={track.title}
                className="flex flex-col rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 text-start"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container leading-none text-md-on-primary-container">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                  {track.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {track.description}
                </p>
              </article>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[28px] border border-md-outline-variant bg-md-surface-low p-6 sm:p-8">
          <div className="max-w-xl space-y-1.5 text-start">
            <h3 className="font-display text-lg font-bold text-foreground">
              {t("schoolCtaTitle")}
            </h3>
            <p className="text-sm leading-relaxed text-muted">
              {t("schoolCtaSub")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/program"
              className="inline-flex h-10 items-center justify-center rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-4 text-xs font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("viewWeeklySchedule")}
            </Link>
            <Link
              to="/register/school"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>{t("enrollSchool")}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
