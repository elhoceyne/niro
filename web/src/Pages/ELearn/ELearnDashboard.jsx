import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  GraduationCap,
  PenTool,
  Play,
  Plus,
  RefreshCw,
  Video,
} from "lucide-react";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { fetchELearnOverview, isELearnPlanBlockedError, resolveELearnAssetUrl } from "@/services/elearn.js";
import { extractApiErrors } from "@/config/axios.js";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { EmptyState, SectionHeader, StatusBadge } from "@/Components/UI/Primitives";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { ELearnPlanGateBanner } from "./ELearnPlanGateBanner";

function formatDurationClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec || 0)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function ELearnDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const schools = useAtomValue(schoolsAtom);
  const activeSchool = schools?.find((s) => String(s.id) === String(activeSchoolId)) || schools?.[0] || null;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [planBlocked, setPlanBlocked] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setPlanBlocked(false);
    try {
      const res = await fetchELearnOverview();
      setData(res);
    } catch (err) {
      if (isELearnPlanBlockedError(err)) {
        setPlanBlocked(true);
      } else {
        setError(extractApiErrors(err).message || t("errorLoadingData", { defaultValue: "Failed to load E-Learn overview." }));
      }
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load, activeSchoolId]);

  const kpis = data?.kpis || {};
  const canCreate = Boolean(data?.permissions?.can_create_session);
  const canManage = Boolean(data?.permissions?.can_manage);

  return (
    <SafeBoundary variant="section" title={t("elearnHubTitle", { defaultValue: "E-Learn Hub" })}>
      <div data-label="elearn-dashboard-page" className="space-y-6">
        <SectionHeader
          title={t("elearnHubTitle", { defaultValue: "E-Learn Portal" })}
          subtitle={t("elearnHubSubtitle", {
            defaultValue: "Real-time collaborative whiteboards, WebRTC classrooms, and step-by-step courses.",
          })}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton variant="secondary" size="sm" onClick={load} loading={loading} data-label="elearn-dashboard-refresh-btn">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("refresh", { defaultValue: "Refresh" })}</span>
              </ActionButton>
              {!planBlocked && (
                <>
                  <Link
                    to="/elearn/whiteboards"
                    data-label="elearn-quick-whiteboards"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
                  >
                    <PenTool className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>{t("elearnWhiteboards", { defaultValue: "Whiteboards" })}</span>
                  </Link>
                  <Link
                    to="/elearn/meetings"
                    data-label="elearn-quick-meetings"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
                  >
                    <Video className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>{t("elearnMeetings", { defaultValue: "Live Meetings" })}</span>
                  </Link>
                  <Link
                    to="/elearn/courses"
                    data-label="elearn-quick-courses"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                  >
                    <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("elearnCourses", { defaultValue: "Courses" })}</span>
                  </Link>
                </>
              )}
            </div>
          }
        />

        {planBlocked ? (
          <ELearnPlanGateBanner school={activeSchool} />
        ) : error ? (
          <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
            {error}
          </div>
        ) : loading && !data ? (
          <CardGridSkeleton count={4} columns={4} />
        ) : (
          <>
            {/* KPI Strip */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <div className="rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-4">
                <div className="text-xs text-muted">{t("elearnPublishedCourses", { defaultValue: "Courses" })}</div>
                <div className="font-mono-num mt-1 text-2xl font-bold text-foreground">{kpis.published_courses ?? 0}</div>
              </div>
              <div className="rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-4">
                <div className="text-xs text-muted">{t("elearnEnrollments", { defaultValue: "Enrollments" })}</div>
                <div className="font-mono-num mt-1 text-2xl font-bold text-foreground">{kpis.enrollments_count ?? 0}</div>
              </div>
              <div className="rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-4">
                <div className="text-xs text-muted">{t("elearnActiveBoards", { defaultValue: "Active Whiteboards" })}</div>
                <div className="font-mono-num mt-1 text-2xl font-bold text-primary">{kpis.active_whiteboards ?? 0}</div>
              </div>
              <div className="rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-4">
                <div className="text-xs text-muted">{t("elearnLiveMeetings", { defaultValue: "Live Rooms" })}</div>
                <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-600">{kpis.live_meetings ?? 0}</div>
              </div>
              <div className="rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-4">
                <div className="text-xs text-muted">
                  {canManage
                    ? t("elearnCourseRevenue", { defaultValue: "Course Revenue" })
                    : t("elearnAvgCompletion", { defaultValue: "Avg Completion" })}
                </div>
                <div className="font-mono-num mt-1 text-2xl font-bold text-foreground">
                  {canManage
                    ? formatCurrency(kpis.course_revenue ?? 0)
                    : `${kpis.avg_completion ?? 0}%`}
                </div>
              </div>
            </div>

            {/* Continue Learning (Student / Enrolled Resume Cards) */}
            {Array.isArray(data?.continue_learning) && data.continue_learning.length > 0 && (
              <section className="space-y-3">
                <h3 className="font-display text-lg font-bold text-foreground">
                  {t("elearnContinueLearning", { defaultValue: "Continue Learning" })}
                </h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {data.continue_learning.map((item) => (
                    <div
                      key={item.enrollment_id}
                      className="flex flex-col justify-between gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-semibold text-foreground">{item.course_title}</h4>
                          <StatusBadge tone="primary">{Math.round(item.progress_percent)}%</StatusBadge>
                        </div>
                        {item.last_lesson_title && (
                          <div className="text-xs text-muted">
                            {t("elearnResumeStep", { defaultValue: "Last step" })}: {item.last_lesson_title}
                            {item.last_position_seconds > 0
                              ? ` · ${formatDurationClock(item.last_position_seconds)}`
                              : ""}
                          </div>
                        )}
                        <div className="h-2 w-full overflow-hidden rounded-full bg-md-surface-container">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${Math.min(100, Math.round(item.progress_percent))}%` }}
                          />
                        </div>
                      </div>
                      <ActionButton
                        size="sm"
                        onClick={() => navigate(`/elearn/learn/${item.course_id}`)}
                        data-label={`elearn-resume-course-${item.course_id}`}
                        className="w-full"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t("elearnResumeBtn", { defaultValue: "Resume Course" })}</span>
                      </ActionButton>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Quick Sessions: Live Whiteboards & Meetings */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PenTool className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h3 className="font-display text-base font-bold text-foreground">
                      {t("elearnWhiteboards", { defaultValue: "Interactive Whiteboards" })}
                    </h3>
                  </div>
                  <Link to="/elearn/whiteboards" className="text-xs font-medium text-primary hover:underline">
                    {canCreate ? t("manageAll", { defaultValue: "Manage all" }) : t("viewAll", { defaultValue: "View all" })}
                  </Link>
                </div>

                {(!data?.whiteboards || data.whiteboards.length === 0) ? (
                  <EmptyState
                    title={t("elearnNoWhiteboards", { defaultValue: "No active whiteboards" })}
                    description={t("elearnNoWhiteboardsDesc", { defaultValue: "Create an open, private, or group whiteboard to collaborate live." })}
                    actionLabel={canCreate ? t("elearnNewWhiteboard", { defaultValue: "New Whiteboard" }) : undefined}
                    onAction={canCreate ? () => navigate("/elearn/whiteboards") : undefined}
                  />
                ) : (
                  <div className="space-y-2.5">
                    {data.whiteboards.map((wb) => (
                      <div
                        key={wb.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-md-outline-variant bg-md-surface-low px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">{wb.title}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                            <span className="font-mono">{wb.join_code}</span>
                            <span>·</span>
                            <span>{wb.delivery_mode === "in_class" ? t("elearnInClass", { defaultValue: "In-Class" }) : t("elearnOnline", { defaultValue: "Online" })}</span>
                          </div>
                        </div>
                        <ActionButton size="xs" onClick={() => navigate(`/elearn/whiteboards/${wb.id}`)} data-label={`elearn-dash-open-wb-${wb.id}`}>
                          <span>{t("elearnOpenBoard", { defaultValue: "Open" })}</span>
                        </ActionButton>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Video className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h3 className="font-display text-base font-bold text-foreground">
                      {t("elearnMeetings", { defaultValue: "WebRTC Video Meetings" })}
                    </h3>
                  </div>
                  <Link to="/elearn/meetings" className="text-xs font-medium text-primary hover:underline">
                    {canCreate ? t("manageAll", { defaultValue: "Manage all" }) : t("viewAll", { defaultValue: "View all" })}
                  </Link>
                </div>

                {(!data?.meetings || data.meetings.length === 0) ? (
                  <EmptyState
                    title={t("elearnNoMeetings", { defaultValue: "No upcoming or live meetings" })}
                    description={t("elearnNoMeetingsDesc", { defaultValue: "Launch a WebRTC conference with screen share & integrated whiteboard." })}
                    actionLabel={canCreate ? t("elearnNewMeeting", { defaultValue: "New Meeting" }) : undefined}
                    onAction={canCreate ? () => navigate("/elearn/meetings") : undefined}
                  />
                ) : (
                  <div className="space-y-2.5">
                    {data.meetings.map((mt) => (
                      <div
                        key={mt.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-md-outline-variant bg-md-surface-low px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-foreground">{mt.title}</span>
                            <StatusBadge tone={mt.status === "live" ? "success" : "info"}>
                              {mt.status}
                            </StatusBadge>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                            <span className="font-mono">{mt.join_code}</span>
                            <span>·</span>
                            <span>{mt.active_participants_count ?? 0}/{mt.max_participants}</span>
                          </div>
                        </div>
                        <ActionButton size="xs" onClick={() => navigate(`/elearn/meetings/${mt.id}`)} data-label={`elearn-dash-join-mt-${mt.id}`}>
                          <span>{t("elearnJoinRoom", { defaultValue: "Join" })}</span>
                        </ActionButton>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Featured Courses */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h3 className="font-display text-lg font-bold text-foreground">
                    {t("elearnRecentCourses", { defaultValue: "Featured School Courses" })}
                  </h3>
                </div>
                <Link to="/elearn/courses" className="text-xs font-medium text-primary hover:underline">
                  {t("viewAll", { defaultValue: "View all" })}
                </Link>
              </div>
              {(!data?.recent_courses || data.recent_courses.length === 0) ? (
                <EmptyState
                  title={t("elearnNoCourses", { defaultValue: "No courses yet" })}
                  description={t("elearnNoCoursesDesc", { defaultValue: "Build structured courses with Markdown, PowerPoint decks, and streaming videos." })}
                  actionLabel={canCreate ? t("elearnCreateCourse", { defaultValue: "Create Course" }) : undefined}
                  onAction={canCreate ? () => navigate("/elearn/courses") : undefined}
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {data.recent_courses.map((course) => (
                    <div
                      key={course.id}
                      className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest"
                    >
                      {course.cover_image ? (
                        <img
                          src={resolveELearnAssetUrl(course.cover_image)}
                          alt={course.title}
                          className="h-36 w-full border-b border-md-outline-variant object-cover"
                        />
                      ) : (
                        <div className="flex h-28 items-center justify-center border-b border-md-outline-variant bg-md-primary-container/30 text-primary">
                          <GraduationCap className="h-9 w-9" aria-hidden="true" />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-display text-base font-bold text-foreground line-clamp-1">
                              {course.title}
                            </h4>
                            <StatusBadge tone={course.status === "published" ? "success" : "neutral"}>
                              {course.status}
                            </StatusBadge>
                          </div>
                          {course.target_audience && (
                            <p className="line-clamp-2 text-xs text-muted">{course.target_audience}</p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-md-outline-variant/60 pt-3">
                          <div className="font-mono-num text-sm font-bold text-primary">
                            {Number(course.effective_price) === 0
                              ? t("free", { defaultValue: "Free" })
                              : formatCurrency(course.effective_price)}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {canCreate && (
                              <ActionButton
                                variant="secondary"
                                size="xs"
                                onClick={() => navigate(`/elearn/courses/${course.id}/edit`)}
                                data-label={`elearn-dash-edit-course-${course.id}`}
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                <span>{t("edit", { defaultValue: "Edit" })}</span>
                              </ActionButton>
                            )}
                            <ActionButton size="xs" onClick={() => navigate(`/elearn/courses`)} data-label={`elearn-dash-view-course-${course.id}`}>
                              <span>{t("view", { defaultValue: "View" })}</span>
                            </ActionButton>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </SafeBoundary>
  );
}

export default ELearnDashboard;
