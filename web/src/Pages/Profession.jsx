import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroProfession } from "@/Components/Carousels/NiroProfession";
import { SafeBoundary } from "@/Components/Resilience";

const NAVBAR_CLASS =
  "z-50 w-full flex flex-wrap items-center justify-between bg-[#0b1f3a] text-white px-4 sm:px-8 lg:px-12 py-3 border-b border-white/10";

const TRACKS = [
  {
    icon: "fa-solid fa-laptop-code",
    title: "Digital & Technical Bootcamps",
    description:
      "Hands-on workshops covering office productivity, web engineering, graphic design, and applied IT workflows.",
  },
  {
    icon: "fa-solid fa-briefcase",
    title: "Career & Management Practice",
    description:
      "Accounting foundations, project coordination, and business communication grounded in real case studies.",
  },
  {
    icon: "fa-solid fa-certificate",
    title: "Portfolio & Competency Assessments",
    description:
      "Finish every track with tangible project deliverables evaluated by working industry practitioners.",
  },
];

export function Profession() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar className={NAVBAR_CLASS} />

      <section className="border-b border-border bg-[#0b1f3a] px-4 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <SafeBoundary title="Showcase unavailable">
            <NiroProfession t={t} />
          </SafeBoundary>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-12 px-4 py-14 sm:px-8 lg:px-12">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Applied training for immediate workplace impact
          </h2>
          <p className="text-sm leading-relaxed text-muted sm:text-base">
            Niro Profession emphasizes practical execution, mentor review, and intensive project-based workshops.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {TRACKS.map((track) => (
            <div
              key={track.title}
              className="rounded-2xl border border-border bg-surface p-6 shadow-xs"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <i className={`${track.icon} text-lg`} />
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold text-foreground">
                {track.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {track.description}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <div className="space-y-1">
            <h3 className="font-display text-xl font-bold text-foreground">
              Looking for upcoming intensive workshops?
            </h3>
            <p className="text-sm text-muted">
              Browse scheduled Dawarat events or create an account to enroll in Niro Profession.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/dawarat"
              className="rounded-xl border border-border bg-surface-elevated px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
            >
              Browse Dawarat
            </Link>
            <Link
              to="/register/profession"
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Enroll in Niro Profession
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
