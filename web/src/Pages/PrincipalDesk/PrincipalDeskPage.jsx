import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAtomValue, useSetAtom } from "jotai";
import moment from "moment";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  GraduationCap,
  Layers,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import {
  activeDepartmentIdAtom,
  activeSchoolIdAtom,
  schoolsAtom,
  setStoredSchoolId,
} from "@/config/tenantAtoms.js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { extractApiErrors } from "@/config/axios.js";
import { useBootstrap } from "@/hooks/useAuth.js";
import { notificationsAtom } from "@/hooks/useNotifications.js";
import {
  fetchDeskStudentSummary,
  fetchPrincipalDeskOverview,
} from "@/services/principalDesk.js";
import {
  ActionButton,
  InlineSpinner,
  SafeBoundary,
} from "@/Components/Resilience";
import { IconButton, SegmentedTabs } from "@/Components/UI/Primitives";
import { DeskTopBar } from "./DeskTopBar";
import { DeskCalendarCard } from "./DeskCalendarCard";
import { DeskQuickExpenseCard } from "./DeskQuickExpenseCard";
import { DeskStudentsListCard } from "./DeskStudentsListCard";
import { DeskDaySessionsCard } from "./DeskDaySessionsCard";
import { DeskTeachersListCard } from "./DeskTeachersListCard";
import { DeskStudentInfoCard } from "./DeskStudentInfoCard";
import { DeskStudentTablesPanel } from "./DeskStudentTablesPanel";
import { DeskGroupTablesPanel } from "./DeskGroupTablesPanel";
import { DeskTeacherTablesPanel } from "./DeskTeacherTablesPanel";
import { DeskDawaratPortal } from "./DeskDawaratPortal";
import { DeskLibraryPortal } from "./DeskLibraryPortal";
import { DeskELearnPortal } from "./DeskELearnPortal";

const STAFF_ROLES = new Set(["admin", "owner", "employee"]);

export function PrincipalDeskPage() {
  const token = window.localStorage.getItem("token");
  if (!token || token === "null" || token === "undefined") {
    return <Navigate to="/login" replace />;
  }

  return <PrincipalDeskShell />;
}

function PrincipalDeskShell() {
  const { t } = useTranslation();
  const { user: bootstrapUser, unreadNotifications, isLoading: bootstrapLoading } =
    useBootstrap();
  const storedUser = useAtomValue(userAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const setActiveSchoolId = useSetAtom(activeSchoolIdAtom);
  const activeDepartmentId = useAtomValue(activeDepartmentIdAtom);
  const schools = useAtomValue(schoolsAtom);
  const setNotifications = useSetAtom(notificationsAtom);

  useEffect(() => {
    if (Array.isArray(unreadNotifications)) {
      setNotifications(unreadNotifications);
    }
  }, [setNotifications, unreadNotifications]);

  const role =
    bootstrapUser?.role ||
    storedUser?.role ||
    window.localStorage.getItem("role") ||
    "";

  const [portal, setPortal] = useState("school");
  const [selectedDate, setSelectedDate] = useState(() =>
    moment().format("YYYY-MM-DD")
  );
  const [currentMonth, setCurrentMonth] = useState(() =>
    moment().format("YYYY-MM")
  );
  const [levelFilter, setLevelFilter] = useState("all");
  const [centerTab, setCenterTab] = useState("student");
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState(null);

  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");

  const [studentSummary, setStudentSummary] = useState(null);
  const [studentLoading, setStudentLoading] = useState(false);

  const overviewReqIdRef = useRef(0);
  const studentReqIdRef = useRef(0);

  const isStaff = STAFF_ROLES.has(role);

  const reloadOverview = useCallback(async () => {
    if (!isStaff) return null;
    const reqId = ++overviewReqIdRef.current;
    setOverviewLoading(true);
    setOverviewError("");
    try {
      const data = await fetchPrincipalDeskOverview({
        date: selectedDate,
        month: currentMonth,
        level_id: levelFilter,
        department_id: activeDepartmentId || undefined,
      });
      if (reqId !== overviewReqIdRef.current) return null;
      setOverview(data);
      if (data?.school?.id && !activeSchoolId) {
        const resolvedId = String(data.school.id);
        setStoredSchoolId(resolvedId);
        setActiveSchoolId(resolvedId);
      }

      const daySessions = Array.isArray(data?.day_sessions)
        ? data.day_sessions
        : [];
      setSelectedSession((prev) => {
        if (prev?.occurrence_id) {
          const match = daySessions.find(
            (s) => s.occurrence_id === prev.occurrence_id
          );
          if (match) return match;
        }
        return daySessions[0] ?? null;
      });

      const teachersList = Array.isArray(data?.teachers) ? data.teachers : [];
      setSelectedTeacherId((prev) => {
        if (prev && teachersList.some((tc) => String(tc.id) === String(prev))) {
          return prev;
        }
        return teachersList[0]?.id ?? null;
      });

      return data;
    } catch (err) {
      if (reqId !== overviewReqIdRef.current) return null;
      setOverviewError(extractApiErrors(err).message);
      return null;
    } finally {
      if (reqId === overviewReqIdRef.current) {
        setOverviewLoading(false);
      }
    }
  }, [isStaff, selectedDate, currentMonth, levelFilter, activeDepartmentId, activeSchoolId, setActiveSchoolId]);

  useEffect(() => {
    if (!isStaff) return undefined;
    reloadOverview();
    return () => {
      overviewReqIdRef.current += 1;
    };
  }, [isStaff, activeSchoolId, reloadOverview]);

  const reloadStudent = useCallback(async () => {
    if (!isStaff || !selectedStudentId) {
      setStudentSummary(null);
      setStudentLoading(false);
      return null;
    }
    const reqId = ++studentReqIdRef.current;
    setStudentLoading(true);
    try {
      const data = await fetchDeskStudentSummary(selectedStudentId);
      if (reqId !== studentReqIdRef.current) return null;
      setStudentSummary(data);
      return data;
    } catch {
      if (reqId !== studentReqIdRef.current) return null;
      setStudentSummary(null);
      return null;
    } finally {
      if (reqId === studentReqIdRef.current) {
        setStudentLoading(false);
      }
    }
  }, [isStaff, selectedStudentId]);

  useEffect(() => {
    if (!isStaff) return undefined;
    reloadStudent();
    return () => {
      studentReqIdRef.current += 1;
    };
  }, [isStaff, activeSchoolId, reloadStudent]);

  const effectiveSchoolId =
    overview?.school?.id ||
    activeSchoolId ||
    bootstrapUser?.school_id ||
    storedUser?.school_id ||
    null;

  const prevSchoolIdRef = useRef(effectiveSchoolId);
  useEffect(() => {
    if (
      prevSchoolIdRef.current &&
      effectiveSchoolId &&
      String(prevSchoolIdRef.current) !== String(effectiveSchoolId)
    ) {
      setSelectedStudentId(null);
    }
    prevSchoolIdRef.current = effectiveSchoolId;
  }, [effectiveSchoolId]);

  const reloadStudentAndOverview = useCallback(async () => {
    await Promise.all([
      reloadOverview(),
      selectedStudentId ? reloadStudent() : Promise.resolve(null),
    ]);
  }, [reloadOverview, reloadStudent, selectedStudentId]);

  const activeSession = useMemo(() => {
    const list = overview?.day_sessions || [];
    if (selectedSession?.occurrence_id) {
      return (
        list.find((s) => s.occurrence_id === selectedSession.occurrence_id) ||
        selectedSession
      );
    }
    return list[0] || null;
  }, [overview?.day_sessions, selectedSession]);

  const activeTeacher = useMemo(() => {
    const list = overview?.teachers || [];
    if (selectedTeacherId) {
      return (
        list.find((tc) => String(tc.id) === String(selectedTeacherId)) || null
      );
    }
    return list[0] || null;
  }, [overview?.teachers, selectedTeacherId]);

  const activeSchoolFallback = useMemo(() => {
    if (overview?.school) return overview.school;
    if (!Array.isArray(schools) || schools.length === 0) return null;
    return (
      schools.find((s) => String(s.id) === String(activeSchoolId)) ||
      schools[0] ||
      null
    );
  }, [overview?.school, schools, activeSchoolId]);

  const centerTabItems = useMemo(
    () => [
      {
        id: "student",
        label: t("deskTabStudent", { defaultValue: "Student" }),
        icon: GraduationCap,
        dataLabel: "desk-center-tab-student",
      },
      {
        id: "group",
        label: t("deskTabGroup", { defaultValue: "Group Session" }),
        icon: Layers,
        dataLabel: "desk-center-tab-group",
      },
      {
        id: "teacher",
        label: t("deskTabTeacher", { defaultValue: "Teacher" }),
        icon: UserCheck,
        dataLabel: "desk-center-tab-teacher",
      },
    ],
    [t]
  );

  const centerContextName = useMemo(() => {
    if (centerTab === "student") {
      const st = studentSummary?.student;
      return st
        ? `${st.firstname || ""} ${st.lastname || ""}`.trim()
        : t("deskNoStudentSelected", { defaultValue: "No student selected" });
    }
    if (centerTab === "group") {
      return (
        activeSession?.group_name ||
        t("deskNoSessionSelected", { defaultValue: "No session selected" })
      );
    }
    return (
      activeTeacher?.name ||
      t("deskNoTeacherSelected", { defaultValue: "No teacher selected" })
    );
  }, [centerTab, studentSummary?.student, activeSession, activeTeacher, t]);

  if (role && !STAFF_ROLES.has(role)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (!role && bootstrapLoading) {
    return (
      <div className="flex h-dvh w-full min-w-0 items-center justify-center bg-md-surface text-foreground">
        <InlineSpinner className="h-6 w-6 text-primary" />
      </div>
    );
  }

  const handleSelectDate = (isoDate) => {
    setSelectedDate(isoDate);
    const nextMonth = isoDate.slice(0, 7);
    if (nextMonth && nextMonth !== currentMonth) {
      setCurrentMonth(nextMonth);
    }
  };

  return (
    <div
      data-label="principal-desk-shell"
      className="flex w-full min-w-0 flex-col overflow-x-hidden bg-md-surface text-foreground lg:h-dvh lg:overflow-hidden max-lg:min-h-dvh max-lg:overflow-y-auto"
    >
      <DeskTopBar
        school={activeSchoolFallback}
        portal={portal}
        onPortalChange={setPortal}
        dailyKpis={overview?.daily_kpis}
        permissions={overview?.permissions || []}
      />

      {portal === "dawarat" ? (
        <main className="flex min-h-0 flex-1 flex-col lg:overflow-hidden">
          <SafeBoundary variant="section">
            <DeskDawaratPortal
              selectedDate={selectedDate}
              activeDepartmentId={activeDepartmentId}
            />
          </SafeBoundary>
        </main>
      ) : portal === "library" ? (
        <main className="flex min-h-0 flex-1 flex-col lg:overflow-hidden">
          <SafeBoundary variant="section">
            <DeskLibraryPortal activeDepartmentId={activeDepartmentId} />
          </SafeBoundary>
        </main>
      ) : portal === "elearn" ? (
        <main className="flex min-h-0 flex-1 flex-col lg:overflow-hidden">
          <SafeBoundary variant="section">
            <DeskELearnPortal activeDepartmentId={activeDepartmentId} />
          </SafeBoundary>
        </main>
      ) : (
        <main className="flex min-h-0 flex-1 flex-col gap-2 p-2.5 lg:overflow-hidden">
          {overviewError ? (
            <div
              role="alert"
              data-label="desk-overview-error"
              className="flex shrink-0 items-center justify-between gap-2 rounded-2xl border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs text-danger"
            >
              <span className="flex items-center gap-1.5 truncate">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{overviewError}</span>
              </span>
              <ActionButton
                type="button"
                variant="secondary"
                size="xs"
                onClick={reloadOverview}
              >
                {t("retry", { defaultValue: "Retry" })}
              </ActionButton>
            </div>
          ) : null}

          <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-12 lg:overflow-hidden">
            {/* Left Rail: Students, Day Group Sessions, Teachers */}
            <aside className="flex min-h-0 flex-col gap-2.5 lg:col-span-3">
              <SafeBoundary variant="section">
                <DeskStudentsListCard
                  schoolId={effectiveSchoolId}
                  selectedStudentId={selectedStudentId}
                  onSelectStudent={(id) => {
                    setSelectedStudentId(id);
                    setCenterTab("student");
                  }}
                  onRefreshParent={reloadOverview}
                />
              </SafeBoundary>

              <SafeBoundary variant="section">
                <DeskDaySessionsCard
                  sessions={overview?.day_sessions || []}
                  levels={overview?.levels || []}
                  levelFilter={levelFilter}
                  onLevelFilterChange={setLevelFilter}
                  selectedOccurrenceId={activeSession?.occurrence_id}
                  onSelectSession={(session) => {
                    setSelectedSession(session);
                    setCenterTab("group");
                  }}
                />
              </SafeBoundary>

              <SafeBoundary variant="section">
                <DeskTeachersListCard
                  teachers={overview?.teachers || []}
                  selectedTeacherId={selectedTeacherId}
                  onSelectTeacher={(teacherId) => {
                    setSelectedTeacherId(teacherId);
                    setCenterTab("teacher");
                  }}
                />
              </SafeBoundary>
            </aside>

            {/* Center Workspace: Student / Group / Teacher Tables */}
            <section
              data-label="desk-center-workspace"
              className="flex min-h-0 flex-col gap-2 overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest p-3 lg:col-span-6"
            >
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant pb-2">
                <SegmentedTabs
                  items={centerTabItems}
                  activeId={centerTab}
                  onChange={setCenterTab}
                />

                <div className="flex min-w-0 max-w-full items-center gap-1.5">
                  <span
                    data-label="desk-center-context"
                    className="max-w-[180px] truncate rounded-full border border-md-outline-variant bg-md-surface-low px-2.5 py-1 text-[11px] font-medium text-foreground"
                    title={centerContextName}
                  >
                    {centerContextName}
                  </span>
                  <IconButton
                    tone="neutral"
                    size="sm"
                    loading={overviewLoading}
                    onClick={reloadStudentAndOverview}
                    dataLabel="desk-refresh-btn"
                    aria-label={t("refresh", { defaultValue: "Refresh" })}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </IconButton>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <SafeBoundary variant="section">
                  {centerTab === "student" ? (
                    <DeskStudentTablesPanel
                      summary={studentSummary}
                      isLoading={studentLoading}
                      onRefresh={reloadStudentAndOverview}
                      selectedSession={activeSession}
                    />
                  ) : centerTab === "group" ? (
                    <DeskGroupTablesPanel
                      session={activeSession}
                      selectedDate={selectedDate}
                      onRefresh={reloadOverview}
                    />
                  ) : (
                    <DeskTeacherTablesPanel
                      teacher={activeTeacher}
                      allTeachers={overview?.teachers || []}
                      onRefresh={reloadOverview}
                    />
                  )}
                </SafeBoundary>
              </div>
            </section>

            {/* Right Rail: Student Info, Square Calendar, Quick Expense */}
            <aside className="flex min-h-0 flex-col gap-2.5 lg:col-span-3">
              <SafeBoundary variant="section">
                <DeskStudentInfoCard
                  summary={studentSummary}
                  isLoading={studentLoading}
                  selectedSession={activeSession}
                  levels={overview?.levels || []}
                  permissions={overview?.permissions || []}
                  onRefreshStudent={reloadStudentAndOverview}
                  onRefreshOverview={reloadOverview}
                />
              </SafeBoundary>

              <DeskCalendarCard
                currentMonth={currentMonth}
                selectedDate={selectedDate}
                calendarDays={overview?.calendar_days || {}}
                onSelectDate={handleSelectDate}
                onMonthChange={setCurrentMonth}
              />

              <DeskQuickExpenseCard
                todayExpenses={overview?.today_expenses}
                departments={overview?.school?.departments || []}
                activeDepartmentId={activeDepartmentId}
                selectedDate={selectedDate}
                permissions={overview?.permissions || []}
                onAdded={reloadOverview}
              />
            </aside>
          </div>
        </main>
      )}
    </div>
  );
}

export default PrincipalDeskPage;
