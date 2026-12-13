import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Award, Headphones, MessageSquare } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroAcademy } from "@/Components/Carousels/NiroAcademy";
import { SafeBoundary } from "@/Components/Resilience";

const TRACKS = [
  {
    icon: MessageSquare,
    title: "CEFR-Aligned Fluency",
    description:
      "Speaking-first modules in English, French, German, and Arabic structured from A1 foundational fluency to C1 mastery.",
  },
  {
    icon: Award,
    title: "Exam & Interview Readiness",
    description:
      "Targeted preparation for IELTS, TCF/DELF, and university language placement interviews with recorded feedback.",
  },
  {
    icon: Headphones,
    title: "Interactive Conversation Labs",
    description:
      "Small interactive speaking circles focused on pronunciation, listening comprehension, and real-world communication.",
  },
];

export function Academy() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-border bg-surface py-12 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SafeBoundary title="Showcase unavailable">
            <NiroAcademy t={t} />
          </SafeBoundary>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-14 sm:px-6">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
            {t("academyPageTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            {t("academyPageSub")}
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
              {t("academyCtaTitle")}
            </h3>
            <p className="text-xs text-muted">
              {t("academyCtaSub")}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/our-teachers"
              className="rounded-md border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              {t("meetEducators")}
            </Link>
            <Link
              to="/register/academy"
              className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              {t("enrollAcademy")}
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
