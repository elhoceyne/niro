import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, BookOpenCheck, Calculator, Users } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroSchool } from "@/Components/Carousels/NiroSchool";
import { SafeBoundary } from "@/Components/Resilience";

const TRACKS = [
  {
    icon: Calculator,
    title: "Mathematics & exact sciences",
    description:
      "Weekly problem-solving clinics in algebra, geometry, physics, and chemistry aligned with national exam rubrics.",
  },
  {
    icon: BookOpenCheck,
    title: "BEM & Baccalaureate preparation",
    description:
      "Timed mock exams, structured revision sheets, and individualized remediation before milestone national assessments.",
  },
  {
    icon: Users,
    title: "Normal, special & individual formats",
    description:
      "Choose standard cohorts, intensive small groups, or 1-on-1 coaching synced directly with parent progress portals.",
  },
];

export function School() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />

      <section className="border-b border-border bg-surface py-12 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SafeBoundary title="Showcase unavailable">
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
          {TRACKS.map((track) => {
            const Icon = track.icon;
            return (
              <article
                key={track.title}
                className="flex flex-col rounded-xl border border-border bg-surface p-6 text-start shadow-2xs"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 leading-none text-primary">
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

        <div className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-border bg-surface p-6 shadow-2xs sm:p-8">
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
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-surface-elevated px-3.5 text-xs font-medium leading-none text-foreground shadow-2xs transition-colors hover:border-border-strong hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("viewWeeklySchedule")}
            </Link>
            <Link
              to="/register/school"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
