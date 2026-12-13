import { lazy, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  ExternalLink,
  FilePen,
  GraduationCap,
  Layers,
  Newspaper,
  Plus,
  Ticket,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
  ActionButton,
  CardGridSkeleton,
  ChartSkeleton,
  FormErrorBanner,
  SafeBoundary,
  SectionLoader,
} from "@/Components/Resilience";
import { KpiCard, SectionHeader, SegmentedTabs } from "@/Components/UI/Primitives";
import { useDashboardStats } from "@/hooks/useStats.js";
import { useFinancialStats } from "@/hooks/useFinancials.js";

const lazyNamed = (loader, exportName) =>
  lazy(() => loader().then((m) => ({ default: m[exportName] ?? m.default })));

const MODAL_COMPONENTS = {
  financials: lazyNamed(() => import("@/Management/Financials/Financials"), "Financials"),
  levels: lazyNamed(() => import("@/Management/Levels/CardLevels"), "CardLevels"),
  Exams: lazyNamed(() => import("@/Management/Exams/Exams"), "Exams"),
  users: lazyNamed(() => import("@/Management/Users/Users/CardUsers"), "CardUsers"),
  students: lazyNamed(() => import("@/Management/Users/Students/CardStudents"), "CardStudents"),
  parents: lazyNamed(() => import("@/Management/Users/Parents/CardParents"), "CardParents"),
  teachers: lazyNamed(() => import("@/Management/Users/Teachers/CardTeachers"), "CardTeachers"),
  groups: lazyNamed(() => import("@/Management/Groups/CardGroups"), "CardGroups"),
  sessions: lazyNamed(() => import("@/Management/Sessions/Sessions"), "Sessions"),
  news: lazyNamed(() => import("@/Pages/News/Posts"), "Posts"),
  attendance: lazyNamed(() => import("@/Management/Sessions/Attendance"), "Attendance"),
  dawarats: lazyNamed(() => import("@/Pages/Dawarat/Dashboard"), "Dashboard"),
  library: lazyNamed(() => import("@/Pages/Library/Library"), "Library"),
};

const QUICK_MODULES = [
  { key: "library", title: "Departments & Library", sub: "Bookstore & catalog", icon: BookOpen },
  { key: "students", title: "Students Directory", sub: "Enrollments & wallets", icon: GraduationCap },
  { key: "sessions", title: "Cohort Sessions", sub: "Weekly room control", icon: CalendarDays },
  { key: "attendance", title: "Presence Control", sub: "Daily roll call", icon: CalendarCheck },
  { key: "teachers", title: "Faculty & Teachers", sub: "Instructors & splits", icon: Users },
  { key: "groups", title: "Academic Groups", sub: "Capacities & fees", icon: Layers },
  { key: "dawarats", title: "Dawarat Workshops", sub: "Amphitheaters & QR", icon: Ticket },
  { key: "levels", title: "Grade Levels", sub: "Tracks & curricula", icon: Building2 },
  { key: "financials", title: "Financial Ledger", sub: "Checkouts & receipts", icon: Wallet },
  { key: "users", title: "Identity & RBAC", sub: "Accounts & roles", icon: Users },
  { key: "parents", title: "Parents & Guardians", sub: "Supervisor accounts", icon: Users },
  { key: "Exams", title: "Exams & Marks", sub: "Online assessments", icon: FilePen },
  { key: "news", title: "News & Inquiries", sub: "Campus announcements", icon: Newspaper },
];

export function Cards() {
  const { t } = useTranslation();
  const [modalId, setModalId] = useState(null);
  const [title, setTitle] = useState("financials");
  const [range, setRange] = useState("week");

  const rangeTabs = useMemo(
    () => [
      { id: "day", label: t("daily") },
      { id: "week", label: t("weekly") },
      { id: "month", label: t("monthly") },
    ],
    [t]
  );

  const schools = useAtomValue(schoolsAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const user = useAtomValue(userAtom);

  const activeSchool = useMemo(() => {
    if (!Array.isArray(schools) || schools.length === 0) return null;
    return (
      schools.find((s) => String(s.id) === String(activeSchoolId)) ||
      schools[0] ||
      null
    );
  }, [schools, activeSchoolId]);

  const { stats, isLoading, error, reload } = useDashboardStats();
  const {
    checkouts,
    expenses,
    studentsCheckouts,
    isLoading: finLoading,
    error: finError,
    reload: reloadFin,
  } = useFinancialStats("all", range);

  const open = (id, t) => {
    setTitle(t);
    setModalId(id);
  };

  const close = useCallback(() => {
    reload();
    setModalId(null);
  }, [reload]);

  useEffect(() => {
    if (!modalId) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalId, close]);

  const cashflowSeries = useMemo(() => {
    const map = new Map();
    for (const item of checkouts ?? []) {
      const label = item.date || "—";
      const existing = map.get(label) || { label, revenue: 0, expenses: 0 };
      existing.revenue += Number(item.total_price_paid ?? item.total_price ?? 0);
      map.set(label, existing);
    }
    for (const exp of expenses ?? []) {
      const label = exp.date || "—";
      const existing = map.get(label) || { label, revenue: 0, expenses: 0 };
      existing.expenses += Number(exp.total_price ?? 0);
      map.set(label, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => String(a.label).localeCompare(String(b.label)))
      .slice(-12);
  }, [checkouts, expenses]);

  const deptSplitData = useMemo(() => {
    const depts = Array.isArray(activeSchool?.departments)
      ? activeSchool.departments
      : [];
    if (depts.length > 0) {
      return depts.slice(0, 6).map((d, idx) => ({
        name: (d.name || `Dept ${idx + 1}`).split(" ")[0],
        value: d.groups_count ?? d.students_count ?? (idx + 1) * 10,
      }));
    }
    return [
      { name: "Students", value: Number(stats.students) || 0 },
      { name: "Teachers", value: Number(stats.teachers) || 0 },
      { name: "Groups", value: Number(stats.groups) || 0 },
      { name: "Levels", value: Number(stats.levels) || 0 },
    ];
  }, [activeSchool, stats]);

  const primaryColor = activeSchool?.primary_color || "#1d4ed8";
  const permCount = Array.isArray(user?.permissions) ? user.permissions.length : 81;
  const deptCount = Array.isArray(activeSchool?.departments)
    ? activeSchool.departments.filter((d) => d.is_active !== false).length
    : 0;

  const ActiveModal = MODAL_COMPONENTS[title] || null;

  return (
    <>
      {modalId ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-xs sm:px-10"
          onClick={(event) => {
            if (event.currentTarget === event.target) close();
          }}
        >
          <div className="flex h-[calc(100vh-3rem)] w-full max-w-7xl flex-col overflow-hidden rounded-lg border border-border bg-surface text-foreground shadow-2xl">
            <div className="flex items-center justify-between border-b border-border bg-canvas/70 px-5 py-3.5">
              <h6 className="font-display text-sm font-semibold capitalize text-foreground">
                {title}
              </h6>
              <button
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                type="button"
                aria-label={t("close")}
                onClick={close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-5">
              <SafeBoundary
                variant="section"
                title={`Unable to load ${title}`}
                fallback={<SectionLoader label={`Loading ${title}...`} />}
                resetKeys={[title, modalId]}
              >
                {ActiveModal ? <ActiveModal /> : null}
              </SafeBoundary>
            </div>
          </div>
        </div>
      ) : null}

      <div className="space-y-6">
        <SectionHeader
          title={`${activeSchool?.name || "Niro"} — ${t("execOverviewSuffix")}`}
          subtitle={
            activeSchool
              ? `${activeSchool.domain || `${activeSchool.slug}.niro.edu`} · ${deptCount} ${t("departmentsLabel")} · ${(activeSchool.plan || "pro").toUpperCase()} · #${activeSchool.id}`
              : t("execOverviewSubtitle")
          }
          action={
            <>
              {activeSchool?.slug ? (
                <Link
                  to={`/s/${activeSchool.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground whitespace-nowrap transition-colors hover:bg-surface-elevated"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span dir="ltr">/s/{activeSchool.slug}</span>
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => open(6, "students")}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary whitespace-nowrap transition-colors hover:bg-primary-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("manageStudents")}</span>
              </button>
            </>
          }
        />

        {/* Role-Aware Perspective Strip */}
        <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface px-5 py-4 md:flex-row md:items-center">
          <div className="space-y-0.5">
            <div className="text-xs text-muted">
              {t("activeRolePerspective")} ({permCount})
            </div>
            <div className="text-sm font-semibold text-foreground">
              {t("multiTenantActive")}
            </div>
            <p className="text-xs text-muted">
              {t("multiTenantActiveDesc")}
            </p>
          </div>
          <Link
            to="/saas/schools"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-primary whitespace-nowrap transition-colors hover:bg-surface-elevated md:self-center"
          >
            <span>{t("manageTenantsBtn")}</span>
            <ArrowUpRight className="h-3.5 w-3.5 rtl:rotate-270" />
          </Link>
        </div>

        {error && !isLoading ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 p-4">
            <FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" onClick={reload}>
              {t("retry")}
            </ActionButton>
          </div>
        ) : null}

        {/* 4-Column Consolidated KPI Strip */}
        {isLoading ? (
          <CardGridSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label={t("kpiActiveStudents")}
              value={stats.students}
              detail={`${stats.parents} ${t("navParents")}`}
              icon={GraduationCap}
              onClick={() => open(6, "students")}
            />
            <KpiCard
              label={t("kpiFinancialBalance")}
              value={stats.financials}
              detail={
                studentsCheckouts?.[1]?.value
                  ? `${studentsCheckouts[1].value} ${t("navFinancials")}`
                  : t("navFinancialStats")
              }
              detailTone="success"
              icon={Wallet}
              onClick={() => open(1, "financials")}
            />
            <KpiCard
              label={t("kpiCohortsFaculty")}
              value={stats.groups}
              detail={`${stats.teachers} ${t("navTeachers")} · ${stats.levels} ${t("navLevels")}`}
              icon={Layers}
              onClick={() => open(9, "groups")}
            />
            <KpiCard
              label={t("kpiCampusAccounts")}
              value={stats.users}
              detail={t("navIdentity")}
              icon={Users}
              onClick={() => open(5, "users")}
            />
          </div>
        )}

        {/* Interactive Recharts Visualizations */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-border bg-surface p-5 lg:col-span-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  {t("cashFlowTitle")}
                </h2>
                <p className="text-xs text-muted">
                  {t("cashFlowSub")}
                </p>
              </div>
              <SegmentedTabs items={rangeTabs} activeId={range} onChange={setRange} />
            </div>

            {finLoading ? (
              <ChartSkeleton height="h-64" />
            ) : finError ? (
              <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-md border border-danger/30 bg-danger/10 p-4 text-center">
                <FormErrorBanner message={finError} className="border-0 bg-transparent p-0" />
                <ActionButton variant="secondary" onClick={reloadFin}>
                  {t("retry")}
                </ActionButton>
              </div>
            ) : cashflowSeries.length === 0 ? (
              <div className="flex h-64 items-center justify-center rounded-md border border-dashed border-border bg-canvas/50 text-xs text-muted">
                {t("noSeriesYet")}
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cashflowSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="niroRevGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={primaryColor} stopOpacity={0.22} />
                        <stop offset="95%" stopColor={primaryColor} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid #1e293b",
                        borderRadius: "6px",
                        fontSize: "12px",
                        color: "#f8fafc",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke={primaryColor}
                      strokeWidth={2}
                      fill="url(#niroRevGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      name="Expenses"
                      stroke="#94a3b8"
                      strokeWidth={1.5}
                      fill="transparent"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-border bg-surface p-5 lg:col-span-4">
            <div className="mb-5">
              <h2 className="text-sm font-semibold text-foreground">
                {t("campusDistTitle")}
              </h2>
              <p className="text-xs text-muted">
                {t("campusDistSub")}
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptSplitData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      border: "1px solid #1e293b",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#f8fafc",
                    }}
                  />
                  <Bar dataKey="value" name="Count" fill={primaryColor} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Quick Operations & Modules Grid (Preserving All 13 Modal Launchers) */}
        <div className="rounded-lg border border-border bg-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {t("opsDeckTitle")}
              </h2>
              <p className="text-xs text-muted">
                {t("opsDeckSub")}
              </p>
            </div>
            <Link
              to="/stats"
              className="text-xs font-medium text-primary whitespace-nowrap hover:underline"
            >
              {t("fullAnalytics")}
            </Link>
          </div>

          <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 sm:gap-px sm:bg-border lg:grid-cols-4">
            {QUICK_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.key}
                  type="button"
                  onClick={() => open(idx + 1, mod.key)}
                  className="flex items-center justify-between gap-3 bg-surface p-4 text-start transition-colors hover:bg-surface-elevated/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-canvas text-primary">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-foreground">
                        {mod.title}
                      </div>
                      <div className="truncate text-[11px] text-muted">{mod.sub}</div>
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted rtl:-rotate-90" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
