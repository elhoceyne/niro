import { lazy, useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import moment from "moment";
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
import { Dialog } from "@/Components/UI/Dialog";
import { KpiCard, SectionHeader, SegmentedTabs } from "@/Components/UI/Primitives";
import { useDashboardStats } from "@/hooks/useStats.js";
import { useFinancialStats } from "@/hooks/useFinancials.js";
import { translatePlan } from "@/utils/i18nDynamic.js";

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
  { key: "library", titleKey: "modLibraryTitle", subKey: "modLibrarySub", icon: BookOpen },
  { key: "students", titleKey: "modStudentsTitle", subKey: "modStudentsSub", icon: GraduationCap },
  { key: "sessions", titleKey: "modSessionsTitle", subKey: "modSessionsSub", icon: CalendarDays },
  { key: "attendance", titleKey: "modAttendanceTitle", subKey: "modAttendanceSub", icon: CalendarCheck },
  { key: "teachers", titleKey: "modTeachersTitle", subKey: "modTeachersSub", icon: Users },
  { key: "groups", titleKey: "modGroupsTitle", subKey: "modGroupsSub", icon: Layers },
  { key: "dawarats", titleKey: "modDawaratsTitle", subKey: "modDawaratsSub", icon: Ticket },
  { key: "levels", titleKey: "modLevelsTitle", subKey: "modLevelsSub", icon: Building2 },
  { key: "financials", titleKey: "modFinancialsTitle", subKey: "modFinancialsSub", icon: Wallet },
  { key: "users", titleKey: "modUsersTitle", subKey: "modUsersSub", icon: Users },
  { key: "parents", titleKey: "modParentsTitle", subKey: "modParentsSub", icon: Users },
  { key: "Exams", titleKey: "modExamsTitle", subKey: "modExamsSub", icon: FilePen },
  { key: "news", titleKey: "modNewsTitle", subKey: "modNewsSub", icon: Newspaper },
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

  const open = (id, moduleKey) => {
    setTitle(moduleKey);
    setModalId(id);
  };

  const close = useCallback(() => {
    reload();
    setModalId(null);
  }, [reload]);

  const cashflowSeries = useMemo(() => {
    const formatBucket = (rawDate) => {
      if (!rawDate) return "—";
      const parsed = moment(rawDate);
      if (!parsed.isValid()) return String(rawDate);
      if (range === "month") return parsed.format("YYYY-MM");
      if (range === "week") {
        return `${parsed.isoWeekYear()}-W${String(parsed.isoWeek()).padStart(2, "0")}`;
      }
      return parsed.format("YYYY-MM-DD");
    };

    const map = new Map();
    for (const item of checkouts ?? []) {
      const label = formatBucket(item.date);
      const existing = map.get(label) || { label, revenue: 0, expenses: 0 };
      existing.revenue += Number(item.total_price_paid ?? item.total_price ?? 0);
      map.set(label, existing);
    }
    for (const exp of expenses ?? []) {
      const label = formatBucket(exp.date);
      const existing = map.get(label) || { label, revenue: 0, expenses: 0 };
      existing.expenses += Number(exp.total_price ?? 0);
      map.set(label, existing);
    }
    return Array.from(map.values())
      .sort((a, b) => String(a.label).localeCompare(String(b.label)))
      .slice(-12);
  }, [checkouts, expenses, range]);

  const deptSplitData = useMemo(() => {
    const depts = Array.isArray(activeSchool?.departments)
      ? activeSchool.departments
      : [];
    const hasDepartmentCounts = depts.some(
      (d) => d?.groups_count != null || d?.students_count != null
    );
    if (depts.length > 0 && hasDepartmentCounts) {
      return depts.slice(0, 6).map((d, idx) => ({
        name: (d.name || `${t("deptSingular")} ${idx + 1}`).split(" ")[0],
        value: Number(d.groups_count ?? d.students_count ?? 0),
      }));
    }
    return [
      { name: t("navStudents"), value: Number(stats.students) || 0 },
      { name: t("navTeachers"), value: Number(stats.teachers) || 0 },
      { name: t("navGroups"), value: Number(stats.groups) || 0 },
      { name: t("navLevels"), value: Number(stats.levels) || 0 },
    ];
  }, [activeSchool, stats, t]);

  const primaryColor = activeSchool?.primary_color || "#1d4ed8";
  const permCount = Array.isArray(user?.permissions) ? user.permissions.length : 81;
  const deptCount = Array.isArray(activeSchool?.departments)
    ? activeSchool.departments.filter((d) => d.is_active !== false).length
    : 0;

  const activeModule = useMemo(
    () => QUICK_MODULES.find((mod) => mod.key === title) || null,
    [title]
  );
  const ActiveModal = MODAL_COMPONENTS[title] || null;
  const dialogTitle = activeModule ? t(activeModule.titleKey) : title;

  return (
    <>
      <Dialog
        open={Boolean(modalId)}
        onClose={close}
        title={dialogTitle}
        subtitle={activeModule ? t(activeModule.subKey) : undefined}
        size="full"
        fixedHeight
        closeLabel={t("close")}
      >
        <SafeBoundary
          variant="section"
          title={t("unableToLoadModule", { module: dialogTitle })}
          fallback={<SectionLoader label={t("loadingModule", { module: dialogTitle })} />}
          resetKeys={[title, modalId]}
        >
          {ActiveModal ? <ActiveModal /> : null}
        </SafeBoundary>
      </Dialog>

      <div className="space-y-6">
        <SectionHeader
          title={`${activeSchool?.name || "Niro"} — ${t("execOverviewSuffix")}`}
          subtitle={
            activeSchool
              ? `${activeSchool.domain || `${activeSchool.slug}.niro.edu`} — ${deptCount} ${t("departmentsLabel")}, ${translatePlan(activeSchool.plan || "pro")} (#${activeSchool.id})`
              : t("execOverviewSubtitle")
          }
          action={
            <>
              {activeSchool?.slug ? (
                <Link
                  to={`/s/${activeSchool.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none text-foreground whitespace-nowrap transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span dir="ltr">/s/{activeSchool.slug}</span>
                </Link>
              ) : null}
              <ActionButton
                variant="primary"
                size="md"
                data-label="manage-students-btn"
                onClick={() => open(6, "students")}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("manageStudents")}</span>
              </ActionButton>
            </>
          }
        />

        {/* Role-Aware Perspective Strip */}
        <div className="flex flex-col justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-low px-5 py-4 md:flex-row md:items-center">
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
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-4 text-xs font-medium leading-none text-md-on-secondary-container whitespace-nowrap transition-[border-radius,background-color] hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:self-center"
          >
            <span>{t("manageTenantsBtn")}</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-rotate-90" aria-hidden="true" />
          </Link>
        </div>

        {error && !isLoading ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-danger/30 bg-danger/10 p-4">
            <FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={reload}>
              {t("retry")}
            </ActionButton>
          </div>
        ) : null}

        {/* 4-Column Consolidated KPI Strip */}
        {isLoading ? (
          <CardGridSkeleton count={4} columns={4} />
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
              detail={`${stats.teachers} ${t("navTeachers")}, ${stats.levels} ${t("navLevels")}`}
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
          <div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-8">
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
              <ChartSkeleton height="h-64" className="border-0! bg-transparent! p-0!" />
            ) : finError ? (
              <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-md border border-danger/30 bg-danger/10 p-4 text-center">
                <FormErrorBanner message={finError} className="border-0 bg-transparent p-0" />
                <ActionButton variant="secondary" size="sm" onClick={reloadFin}>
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
                      name={t("chartRevenue")}
                      stroke={primaryColor}
                      strokeWidth={2}
                      fill="url(#niroRevGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      name={t("chartExpenses")}
                      stroke="#94a3b8"
                      strokeWidth={1.5}
                      fill="transparent"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-4">
            <div className="mb-5">
              <h2 className="text-sm font-semibold text-foreground">
                {t("campusDistTitle")}
              </h2>
              <p className="text-xs text-muted">
                {t("campusDistSub")}
              </p>
            </div>
            {isLoading && !activeSchool?.departments?.length ? (
              <ChartSkeleton height="h-64" className="border-0! bg-transparent! p-0!" />
            ) : (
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
                    <Bar dataKey="value" name={t("chartCount")} fill={primaryColor} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Quick Operations & Modules Grid (Preserving All 13 Modal Launchers) */}
        <div className="overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest">
          <div className="flex items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-low/60 px-5 py-4">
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
              className="rounded-full bg-md-secondary-container px-3.5 py-1.5 text-xs font-medium text-md-on-secondary-container whitespace-nowrap transition-colors hover:bg-md-surface-highest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("fullAnalytics")}
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.key}
                  type="button"
                  data-label={`quick-module-${mod.key}`}
                  onClick={() => open(idx + 1, mod.key)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5 text-start transition-colors hover:border-primary/40 hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-primary/15 bg-md-primary-container text-md-on-primary-container leading-none">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-foreground">
                        {t(mod.titleKey)}
                      </div>
                      <div className="truncate text-xs text-muted">{t(mod.subKey)}</div>
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted rtl:-rotate-90" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
