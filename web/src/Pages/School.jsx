import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroSchool } from "@/Components/Carousels/NiroSchool";
import { SafeBoundary } from "@/Components/Resilience";

const NAVBAR_CLASS =
  "z-50 w-full flex flex-wrap items-center justify-between bg-[#0b1f3a] text-white px-4 sm:px-8 lg:px-12 py-3 border-b border-white/10";

const TRACKS = [
  {
    icon: "fa-solid fa-square-root-variable",
    title: "Mathematics & Exact Sciences",
    description:
      "Weekly problem-solving clinics in Algebra, Geometry, Physics, and Chemistry aligned with national exam rubrics.",
  },
  {
    icon: "fa-solid fa-book-open-reader",
    title: "BEM & Baccalaureate Preparation",
    description:
      "Timed mock exams, structured revision sheets, and individualized remediation before milestone national assessments.",
  },
  {
    icon: "fa-solid fa-users-rectangle",
    title: "Normal, Special & Individual Formats",
    description:
      "Choose standard cohorts, intensive small groups, or 1-on-1 coaching synced directly with parent progress portals.",
  },
];

export function School() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar className={NAVBAR_CLASS} />

      <section className="border-b border-border bg-[#0b1f3a] px-4 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <SafeBoundary title="Showcase unavailable">
            <NiroSchool t={t} />
          </SafeBoundary>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-12 px-4 py-14 sm:px-8 lg:px-12">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Academic support built around every grade level
          </h2>
          <p className="text-sm leading-relaxed text-muted sm:text-base">
            Niro School pairs experienced subject specialists with clear weekly timetables and parent-visible attendance.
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
              Explore active School groups and weekly times
            </h3>
            <p className="text-sm text-muted">
              Browse available cohorts by grade level or enroll directly in Niro School.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/program"
              className="rounded-xl border border-border bg-surface-elevated px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
            >
              View weekly schedule
            </Link>
            <Link
              to="/register/school"
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Enroll in Niro School
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
