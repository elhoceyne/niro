import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { Index as IndexCarousel } from "@/Components/Carousels/Index";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { SafeBoundary } from "@/Components/Resilience";

const NAVBAR_CLASS =
  "z-50 w-full flex flex-wrap items-center justify-between bg-[#0b1f3a] text-white px-4 sm:px-8 lg:px-12 py-3 border-b border-white/10";

const BRANCHES = [
  {
    key: "school",
    title: "Niro School",
    subtitle: "Academic support across middle and high school levels",
    to: "/school",
    icon: "fa-solid fa-graduation-cap",
    accent: "from-blue-500/15 via-slate-100 to-sky-500/10",
    badge: "Support Lessons",
  },
  {
    key: "academy",
    title: "Niro Academy",
    subtitle: "Practical language fluency and communication tracks",
    to: "/academy",
    icon: "fa-solid fa-language",
    accent: "from-sky-500/15 via-slate-100 to-cyan-500/10",
    badge: "Languages",
  },
  {
    key: "profession",
    title: "Niro Profession",
    subtitle: "Applied technical training built for real careers",
    to: "/profession",
    icon: "fa-solid fa-briefcase",
    accent: "from-emerald-500/15 via-slate-100 to-teal-500/10",
    badge: "Vocational",
  },
  {
    key: "library",
    title: "Niro Library",
    subtitle: "Textbooks, study guides, and academic kits in one catalog",
    to: "/library",
    icon: "fa-solid fa-book-open",
    accent: "from-violet-500/15 via-slate-100 to-indigo-500/10",
    badge: "Resources",
  },
  {
    key: "dawarat",
    title: "Niro Dawarat",
    subtitle: "Intensive amphitheater workshops and exam bootcamps",
    to: "/dawarat",
    icon: "fa-solid fa-chalkboard-user",
    accent: "from-amber-500/15 via-slate-100 to-orange-500/10",
    badge: "Workshops",
    wide: true,
  },
];

export function Index() {
  const { t } = useTranslation();

  const benefits = [
    {
      icon: "fa-solid fa-layer-group",
      title: "Structured hybrid learning",
      description: t("benefits1"),
    },
    {
      icon: "fa-solid fa-chalkboard-user",
      title: "Dedicated faculty",
      description: t("benefits2"),
    },
    {
      icon: "fa-solid fa-chart-line",
      title: "Continuous feedback",
      description: t("benefits3"),
    },
  ];

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar className={NAVBAR_CLASS} />

      <SafeBoundary title="Showcase unavailable" description="Refresh to reload the Niro hero showcase.">
        <IndexCarousel />
      </SafeBoundary>

      {/* Why Niro */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-8 lg:px-12">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <NiroLogo size="md" subBrand="Pedagogy & Platform" />
            <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {t("benefitsTitle")}
            </h2>
            <p className="max-w-md text-base leading-relaxed text-muted">
              {t("educationGroupText")}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/about"
                className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated"
              >
                Explore our mission
              </Link>
              <Link
                to="/our-teachers"
                className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                Meet our educators
              </Link>
            </div>
          </div>

          <div className="grid gap-4 lg:col-span-7">
            {benefits.map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <i className={`${item.icon} text-lg`} />
                </span>
                <div className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5 Branches Grid */}
      <section className="border-y border-border bg-surface-elevated/60 py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-8 lg:px-12">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {t("departmentsTitle")}
              </h2>
              <p className="text-base leading-relaxed text-muted">
                {t("departmentsText")}
              </p>
            </div>
            <Link
              to="/program"
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
            >
              View full schedule
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {BRANCHES.map((branch) => (
              <Link
                key={branch.key}
                to={branch.to}
                className={`group overflow-hidden rounded-2xl border border-border bg-surface shadow-xs transition-colors hover:border-primary/50 ${
                  branch.wide ? "md:col-span-2 xl:col-span-2" : ""
                }`}
              >
                <div className="relative overflow-hidden">
                  <div
                    className={`flex w-full flex-col items-center justify-center gap-3 bg-gradient-to-br ${branch.accent} p-6 text-center transition-transform duration-300 group-hover:scale-[1.01] ${
                      branch.wide ? "aspect-16/9 xl:aspect-21/9" : "aspect-16/10"
                    }`}
                  >
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border/70 bg-surface text-primary shadow-sm">
                      <i className={`${branch.icon} text-xl`} />
                    </span>
                    <span className="text-xs font-medium uppercase tracking-wider text-muted">
                      {branch.title} Media Placeholder
                    </span>
                  </div>
                  <span className="absolute start-3 top-3 rounded-full bg-slate-950/75 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
                    {branch.badge}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 p-5">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-bold text-foreground">
                      {branch.title}
                    </h3>
                    <p className="text-sm text-muted">{branch.subtitle}</p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary">
                    <i className="fa-solid fa-arrow-right text-xs rtl:rotate-180" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Platform & Mobile Companion Preview */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-8 lg:px-12">
        <div className="grid items-center gap-10 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <h2 className="font-display text-3xl font-bold tracking-tight text-foreground">
              {t("getItNowTitle")}
            </h2>
            <p className="text-base leading-relaxed text-muted">
              {t("getItNowText")}
            </p>
            <p className="text-sm leading-relaxed text-foreground">
              {t("appDescription")}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                {t("getStartedButton")}
              </Link>
              <Link
                to="/library"
                className="inline-flex items-center justify-center rounded-xl border border-border bg-surface-elevated px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
              >
                Browse Niro Library
              </Link>
              <Link
                to="/dawarat"
                className="inline-flex items-center justify-center rounded-xl border border-border bg-surface-elevated px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
              >
                Reserve Dawarat Seat
              </Link>
            </div>
          </div>

          {/* Niro Companion UI preview card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-border bg-[#0b1f3a] p-5 text-white shadow-xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <NiroLogo variant="white" size="sm" subBrand="Student & Parent Companion" />
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-300">
                  Live sync
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Weekly sessions</span>
                    <i className="fa-solid fa-calendar-week text-sky-300" />
                  </div>
                  <p className="mt-2 font-display text-lg font-bold text-white">
                    Timetable & Rooms
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    Instant schedule updates and room assignments
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Attendance & exams</span>
                    <i className="fa-solid fa-clipboard-check text-amber-300" />
                  </div>
                  <p className="mt-2 font-display text-lg font-bold text-white">
                    Progress Reports
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    Presence logs, grades, and online assessments
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-300">Financial transparency</p>
                      <p className="font-display text-base font-semibold text-white">
                        Digital tuition receipts & Dawarat tickets
                      </p>
                    </div>
                    <Link
                      to="/program"
                      className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#0b1f3a] transition-colors hover:bg-slate-100"
                    >
                      Open schedule
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
