import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Award, Headphones, MessageSquare } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroAcademy } from "@/Components/Carousels/NiroAcademy";
import { SafeBoundary } from "@/Components/Resilience";

const TRACKS_EN = [
  {
    icon: MessageSquare,
    title: "CEFR-aligned fluency",
    description:
      "Speaking-first modules in English, French, German, and Arabic structured from A1 foundational fluency to C1 mastery.",
  },
  {
    icon: Award,
    title: "Exam and interview readiness",
    description:
      "Targeted preparation for IELTS, TCF/DELF, and university language placement interviews with recorded feedback.",
  },
  {
    icon: Headphones,
    title: "Interactive conversation labs",
    description:
      "Small interactive speaking circles focused on pronunciation, listening comprehension, and real-world communication.",
  },
];

const TRACKS_AR = [
  {
    icon: MessageSquare,
    title: "إتقان متدرج وفق معيار CEFR",
    description:
      "وحدات ترتكز على التحدث باللغات الإنجليزية والفرنسية والألمانية والعربية من المستوى التأسيسي A1 حتى الإتقان C1.",
  },
  {
    icon: Award,
    title: "التحضير للامتحانات والمقابلات",
    description:
      "تدريب موجه لاختبارات IELTS وTCF/DELF ومقابلات تحديد المستوى الجامعي مع تقييم مسجل للأداء.",
  },
  {
    icon: Headphones,
    title: "مخابر المحادثة التفاعلية",
    description:
      "حلقات محادثة مصغرة تركز على سلامة النطق، الفهم السماعي، والتواصل العملي في مواقف الحياة اليومية.",
  },
];

export function Academy() {
  const { t, i18n } = useTranslation();
  const tracks = i18n.language === "ar" ? TRACKS_AR : TRACKS_EN;

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-md-outline-variant bg-md-surface-low py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SafeBoundary title="Showcase unavailable">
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
