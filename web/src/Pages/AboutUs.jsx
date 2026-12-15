import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Compass, Layers, ShieldCheck, UserCheck } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { SafeImage } from "@/Components/UI/Primitives";
import { fetchPublicSchools } from "@/services/schools.js";
import { campusHero } from "@/assets/images";

const PILLARS = [
  {
    icon: Compass,
    title: "Strict per-school tenant isolation",
    description:
      "Niro does not own students, teachers, or library inventory. Every subscribing institution runs inside its own isolated X-School-Id boundary with custom branding and domains.",
  },
  {
    icon: ShieldCheck,
    title: "Zero-duplicate global identity",
    description:
      "A student, teacher, or parent studying or teaching at multiple subscribing schools shares one global account record while keeping cohorts, checkouts, receipts, and scores isolated per school.",
  },
  {
    icon: Layers,
    title: "Per-department or global module scope",
    description:
      "Configure unlimited departments per school and decide per module whether Library, Dawarat ticketing, Teachers, or Groups are isolated by department or shared within that school.",
  },
];

export function AboutUs() {
  const { t } = useTranslation();
  const [schools, setSchools] = useState([]);

  useEffect(() => {
    let active = true;
    fetchPublicSchools({ perPage: 6 })
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setSchools(rows);
      })
      .catch(() => {
        if (active) setSchools([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />

      <section className="border-b border-md-outline-variant bg-md-surface-low py-12 sm:py-16">
        <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="flex flex-col justify-center space-y-5 text-start lg:col-span-6">
            <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[3.5rem]">
              {t("aboutHeadline")}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted">
              {t("educationGroupText")}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/#niro-contact"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-5 text-sm font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span>{t("heroPrimaryCta")}</span>
                <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex h-10 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-lowest px-5 text-sm font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("contactAdmissions")}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[28px] border border-md-outline-variant bg-md-surface-lowest">
              <SafeImage
                src={campusHero}
                alt="Niro School Management SaaS"
                className="h-full min-h-[280px] w-full object-cover sm:min-h-[340px]"
              />
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-14 px-4 py-14 sm:px-6">
        <section className="space-y-6">
          <div className="max-w-2xl space-y-1.5 text-start">
            <h2 className="font-display text-3xl font-bold leading-[1.1] tracking-[-0.025em] text-foreground sm:text-4xl">
              {t("aboutPillarsTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              {t("aboutPillarsSub")}
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  className="flex flex-col rounded-[24px] border border-md-outline-variant bg-md-surface-low p-6 text-start"
                >
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container leading-none text-md-on-primary-container">
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {pillar.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="space-y-6">
          <div className="max-w-2xl space-y-1.5 text-start">
            <h2 className="font-display text-3xl font-bold leading-[1.1] tracking-[-0.025em] text-foreground sm:text-4xl">
              {t("aboutBranchesTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              {t("aboutBranchesSub")}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {schools.length > 0 ? (
              schools.map((school) => (
                <Link
                  key={school.id || school.slug}
                  to={`/s/${school.slug}`}
                  className="group flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-start transition-colors hover:border-primary/45 hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                      {school.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted">
                      {school.tagline || school.description || t("departmentsText")}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium leading-none text-primary">
                    <span>{t("exploreBranch")}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))
            ) : (
              <Link
                to="/#niro-contact"
                className="group flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-start transition-colors hover:border-primary/45 hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:col-span-2 lg:col-span-3"
              >
                <div className="space-y-1.5">
                  <h3 className="font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                    {t("walkthroughFormTitle")}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">{t("walkthroughBody")}</p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium leading-none text-primary">
                  <span>{t("heroPrimaryCta")}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
