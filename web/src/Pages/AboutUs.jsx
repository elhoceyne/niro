import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Compass, Layers, UserCheck } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { SafeImage } from "@/Components/UI/Primitives";
import { campusHero } from "@/assets/images";

const PILLARS = [
  {
    icon: Compass,
    title: "Structured progression",
    description:
      "Every grade level and skill track follows a clear syllabus with measurable checkpoints instead of ad-hoc tutoring.",
  },
  {
    icon: UserCheck,
    title: "Small-group mentorship",
    description:
      "Educators track individual attendance, exam performance, and comprehension gaps in focused cohorts.",
  },
  {
    icon: Layers,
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
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-border bg-surface py-12 sm:py-16">
        <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
            <div className="text-xs font-medium text-muted">
              {t("aboutEyebrow")}
            </div>
            <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
              {t("aboutHeadline")}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted">
              {t("educationGroupText")}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
              >
                <span>{t("register")}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                {t("contactAdmissions")}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-lg border border-border bg-canvas">
              <SafeImage
                src={campusHero}
                alt="Niro Campus Complex"
                className="h-full min-h-[280px] w-full object-cover sm:min-h-[340px]"
              />
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-14 px-4 py-14 sm:px-6">
        <section className="space-y-6">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
              {t("aboutPillarsTitle")}
            </h2>
            <p className="text-sm text-muted">
              {t("aboutPillarsSub")}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-lg border border-border bg-surface p-6"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-canvas text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-6">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
              {t("aboutBranchesTitle")}
            </h2>
            <p className="text-sm text-muted">
              {t("aboutBranchesSub")}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BRANCH_OVERVIEW.map((branch) => (
              <Link
                key={branch.name}
                to={branch.to}
                className="group flex flex-col justify-between rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/50"
              >
                <div className="space-y-1.5">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {branch.name}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted">{branch.focus}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <span>{t("exploreBranch")}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
