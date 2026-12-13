import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

const NAVBAR_CLASS =
  "z-50 w-full flex flex-wrap items-center justify-between bg-[#0b1f3a] text-white px-4 sm:px-8 lg:px-12 py-3 border-b border-white/10";

const PILLARS = [
  {
    icon: "fa-solid fa-compass",
    title: "Structured progression",
    description:
      "Every grade level and skill track follows a clear syllabus with measurable checkpoints instead of ad-hoc tutoring.",
  },
  {
    icon: "fa-solid fa-user-check",
    title: "Small-group mentorship",
    description:
      "Educators track individual attendance, exam performance, and comprehension gaps in focused cohorts.",
  },
  {
    icon: "fa-solid fa-diagram-project",
    title: "Connected campus portal",
    description:
      "Students, parents, teachers, and administrators work from one shared schedule, assessment, and receipt record.",
  },
];

const BRANCH_OVERVIEW = [
  {
    name: "Niro School",
    focus: "Middle & high school academic support across core subjects.",
    to: "/school",
  },
  {
    name: "Niro Academy",
    focus: "Structured language fluency and communication certification.",
    to: "/academy",
  },
  {
    name: "Niro Profession",
    focus: "Hands-on vocational programs aligned with real workplace tools.",
    to: "/profession",
  },
  {
    name: "Niro Library",
    focus: "Curated textbooks, exam workbooks, and learning supplies.",
    to: "/library",
  },
  {
    name: "Niro Dawarat",
    focus: "Intensive amphitheater bootcamps with reserved seating.",
    to: "/dawarat",
  },
];

export function AboutUs() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar className={NAVBAR_CLASS} />

      <section className="bg-[#0b1f3a] px-4 py-14 text-white sm:px-8 lg:px-12 lg:py-20">
        <div className="mx-auto max-w-7xl space-y-6">
          <NiroLogo variant="white" size="md" subBrand="About Niro" />
          <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
            One campus built for clarity, discipline, and measurable student progress.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            {t("educationGroupText")}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/register"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#0b1f3a] transition-colors hover:bg-slate-100"
            >
              Create account
            </Link>
            <Link
              to="/contact"
              className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
            >
              Contact admissions
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-16 px-4 py-14 sm:px-8 lg:px-12">
        <section className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Pedagogical pillars
            </h2>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              How Niro organizes instruction, mentorship, and accountability across every branch.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="rounded-2xl border border-border bg-surface p-6 shadow-xs"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <i className={`${pillar.icon} text-lg`} />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-foreground">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Five specialized learning branches
              </h2>
              <p className="text-sm leading-relaxed text-muted sm:text-base">
                Each branch serves a distinct stage of learning while sharing one unified Niro account.
              </p>
            </div>
            <Link
              to="/program"
              className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
            >
              Explore weekly schedule
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BRANCH_OVERVIEW.map((branch) => (
              <Link
                key={branch.name}
                to={branch.to}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-primary/50"
              >
                <div className="space-y-2">
                  <h3 className="font-display text-lg font-bold text-foreground group-hover:text-primary">
                    {branch.name}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">{branch.focus}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-primary">
                  Open branch
                  <i className="fa-solid fa-arrow-right text-[10px] rtl:rotate-180" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <h2 className="font-display text-2xl font-bold text-foreground">
                Ready to place a student or book a campus visit?
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                Speak directly with our coordinators or create your student or parent account online.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/contact"
                className="rounded-xl border border-border bg-surface-elevated px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
              >
                Contact us
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                Get started
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
