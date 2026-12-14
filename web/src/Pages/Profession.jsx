import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Award, Briefcase, Laptop } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroProfession } from "@/Components/Carousels/NiroProfession";
import { SafeBoundary } from "@/Components/Resilience";

const TRACKS = [
  {
    icon: Laptop,
    title: "Digital & Technical Bootcamps",
    description:
      "Hands-on workshops covering office productivity, web engineering, graphic design, and applied IT workflows.",
  },
  {
    icon: Briefcase,
    title: "Career & Management Practice",
    description:
      "Accounting foundations, project coordination, and business communication grounded in real case studies.",
  },
  {
    icon: Award,
    title: "Portfolio & Competency Assessments",
    description:
      "Finish every track with tangible project deliverables evaluated by working industry practitioners.",
  },
];

export function Profession() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-border bg-surface py-12 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SafeBoundary title="Showcase unavailable">
            <NiroProfession t={t} />
          </SafeBoundary>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-14 sm:px-6">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
            {t("professionPageTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            {t("professionPageSub")}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {TRACKS.map((track) => {
            const Icon = track.icon;
            return (
              <div
                key={track.title}
                className="rounded-xl border border-border bg-surface p-6"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 leading-none text-primary">
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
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

        <div className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-border bg-surface-elevated/70 p-6 sm:p-8">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-foreground">
              {t("professionCtaTitle")}
            </h3>
            <p className="text-xs leading-relaxed text-muted">
              {t("professionCtaSub")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/dawarat"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-surface-elevated px-3.5 text-xs font-medium leading-none text-foreground shadow-2xs transition-colors hover:border-border-strong hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("browseDawarat")}
            </Link>
            <Link
              to="/register/profession"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("enrollProfession")}
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
