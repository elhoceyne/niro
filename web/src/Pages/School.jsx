import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BookOpenCheck, Calculator, Users } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroSchool } from "@/Components/Carousels/NiroSchool";
import { SafeBoundary } from "@/Components/Resilience";

const TRACKS = [
  {
    icon: Calculator,
    title: "Mathematics & Exact Sciences",
    description:
      "Weekly problem-solving clinics in Algebra, Geometry, Physics, and Chemistry aligned with national exam rubrics.",
  },
  {
    icon: BookOpenCheck,
    title: "BEM & Baccalaureate Preparation",
    description:
      "Timed mock exams, structured revision sheets, and individualized remediation before milestone national assessments.",
  },
  {
    icon: Users,
    title: "Normal, Special & Individual Formats",
    description:
      "Choose standard cohorts, intensive small groups, or 1-on-1 coaching synced directly with parent progress portals.",
  },
];

export function School() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-border bg-surface py-12 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SafeBoundary title="Showcase unavailable">
            <NiroSchool t={t} />
          </SafeBoundary>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-14 sm:px-6">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
            {t("schoolPageTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            {t("schoolPageSub")}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {TRACKS.map((track) => {
            const Icon = track.icon;
            return (
              <div
                key={track.title}
                className="rounded-lg border border-border bg-surface p-6"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-canvas text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                  {track.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {track.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-6 rounded-lg border border-border bg-canvas/70 p-6 sm:p-8">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-foreground">
              {t("schoolCtaTitle")}
            </h3>
            <p className="text-xs text-muted">
              {t("schoolCtaSub")}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/program"
              className="rounded-md border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              {t("viewWeeklySchedule")}
            </Link>
            <Link
              to="/register/school"
              className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              {t("enrollSchool")}
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
