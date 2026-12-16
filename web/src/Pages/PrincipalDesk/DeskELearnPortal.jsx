import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  Download,
  ExternalLink,
  PenTool,
  RefreshCw,
  Video,
  Wallet,
} from "lucide-react";
import { fetchELearnOverview, isELearnPlanBlockedError } from "@/services/elearn.js";
import { exportPayoutsCsv, previewPayouts, settlePayout } from "@/services/payouts.js";
import { extractApiErrors } from "@/config/axios.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { ActionButton } from "@/Components/Resilience";
import { StatusBadge } from "@/Components/UI/Primitives";
import { formatCurrency } from "@/utils/i18nDynamic.js";

export function DeskELearnPortal({ activeDepartmentId }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [payoutRows, setPayoutRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [planBlocked, setPlanBlocked] = useState(false);
  const [settlingKey, setSettlingKey] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setPlanBlocked(false);
    try {
      const deptParam =
        activeDepartmentId && activeDepartmentId !== "all"
          ? { department_id: activeDepartmentId }
          : {};
      const [ov, payRes] = await Promise.all([
        fetchELearnOverview(),
        previewPayouts({
          category: "elearn_course_teacher",
          ...deptParam,
        }).catch(() => ({ data: [] })),
      ]);
      setOverview(ov);
      setPayoutRows(payRes?.data || []);
    } catch (err) {
      if (isELearnPlanBlockedError(err)) {
        setPlanBlocked(true);
      } else {
        notifyError(extractApiErrors(err).message);
      }
    } finally {
      setLoading(false);
    }
  }, [activeDepartmentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSettle = async (row) => {
    if (!row?.unpaid_items?.length) return;
    setSettlingKey(row.recipient_key);
    try {
      await settlePayout({
        category: "elearn_course_teacher",
        recipient_key: row.recipient_key,
        recipient_type: row.recipient_type || "teacher",
        recipient_teacher_id: row.recipient_teacher_id,
        recipient_name: row.recipient_name,
        department_id: row.department_id,
        payment_method: "cash",
        items: row.unpaid_items,
      });
      notifySuccess(t("payoutSettledSuccess", { defaultValue: "Course teacher payout settled." }));
      loadData();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSettlingKey("");
    }
  };

  const handleExportCsv = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await exportPayoutsCsv(
        {
          category: "elearn_course_teacher",
          ...(activeDepartmentId && activeDepartmentId !== "all"
            ? { department_id: activeDepartmentId }
            : {}),
        },
        "elearn-payouts.csv"
      );
      notifySuccess(
        t("deskPayoutsExported", { defaultValue: "Course teacher payouts CSV exported." })
      );
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setIsExporting(false);
    }
  };

  if (planBlocked) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-lg space-y-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 text-center">
          <h3 className="font-display text-lg font-bold text-foreground">
            {t("elearnPlanRequiredTitle", { defaultValue: "E-Learn Plan Not Activated" })}
          </h3>
          <p className="text-xs text-muted">
            {t("elearnPlanRequiredDesc", {
              defaultValue: "Activate the E-Learn or Enterprise plan for this school to use Whiteboards, WebRTC Meetings, and Courses.",
            })}
          </p>
          <ActionButton
            size="sm"
            dataLabel="desk-elearn-manage-plan"
            onClick={() => navigate("/saas/schools")}
          >
            {t("elearnActivatePlanCta", { defaultValue: "Manage School Plan" })}
          </ActionButton>
        </div>
      </div>
    );
  }

  const kpis = overview?.kpis || {};

  return (
    <div data-label="desk-elearn-portal" className="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:overflow-hidden">
      {/* Top KPI + Quick Portal Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-lowest px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-mono-num">
            {t("elearnPublishedCourses", { defaultValue: "Courses" })}: <strong>{kpis.published_courses ?? 0}</strong>
          </span>
          <span className="font-mono-num">
            {t("elearnEnrollments", { defaultValue: "Enrollments" })}: <strong>{kpis.enrollments_count ?? 0}</strong>
          </span>
          <span className="font-mono-num text-primary">
            {t("elearnActiveBoards", { defaultValue: "Whiteboards" })}: <strong>{kpis.active_whiteboards ?? 0}</strong>
          </span>
          <span className="font-mono-num text-emerald-600">
            {t("elearnLiveMeetings", { defaultValue: "Live Rooms" })}: <strong>{kpis.live_meetings ?? 0}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <ActionButton
            variant="secondary"
            size="xs"
            dataLabel="desk-elearn-refresh"
            onClick={loadData}
            loading={loading}
          >
            <RefreshCw className="h-3 w-3" />
            <span>{t("refresh", { defaultValue: "Refresh" })}</span>
          </ActionButton>
          <ActionButton
            size="xs"
            dataLabel="desk-elearn-whiteboards"
            onClick={() => navigate("/elearn/whiteboards")}
          >
            <PenTool className="h-3 w-3" />
            <span>{t("elearnWhiteboards", { defaultValue: "Whiteboards" })}</span>
          </ActionButton>
          <ActionButton
            size="xs"
            dataLabel="desk-elearn-meetings"
            onClick={() => navigate("/elearn/meetings")}
          >
            <Video className="h-3 w-3" />
            <span>{t("elearnMeetings", { defaultValue: "Meetings" })}</span>
          </ActionButton>
          <ActionButton
            size="xs"
            dataLabel="desk-elearn-courses"
            onClick={() => navigate("/elearn/courses")}
          >
            <BookOpen className="h-3 w-3" />
            <span>{t("elearnCourses", { defaultValue: "Courses" })}</span>
          </ActionButton>
        </div>
      </div>

      {/* 3-Column No-Scroll Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-3 lg:overflow-hidden">
        {/* Whiteboards & Meetings */}
        <section className="flex min-h-0 flex-col rounded-[20px] border border-md-outline-variant bg-md-surface-lowest p-3.5">
          <div className="mb-2 flex items-center justify-between border-b border-md-outline-variant pb-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <PenTool className="h-3.5 w-3.5 text-primary" />
              <span>{t("elearnLiveSessions", { defaultValue: "Active Whiteboards & Rooms" })}</span>
            </h3>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto">
            {(overview?.whiteboards || []).map((wb) => (
              <div key={wb.id} className="flex items-center justify-between gap-2 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-foreground">{wb.title}</div>
                  <div className="font-mono text-[11px] text-muted">{wb.join_code} · {wb.delivery_mode}</div>
                </div>
                <ActionButton
                  size="icon-sm"
                  dataLabel={`desk-elearn-open-board-${wb.id}`}
                  onClick={() => navigate(`/elearn/whiteboards/${wb.id}`)}
                  aria-label={t("elearnOpenStudio", { defaultValue: "Open Board" })}
                  tooltip={t("elearnOpenStudio", { defaultValue: "Open Board" })}
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </ActionButton>
              </div>
            ))}
            {(overview?.meetings || []).map((mt) => (
              <div key={mt.id} className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-foreground">{mt.title}</div>
                  <div className="font-mono text-[11px] text-muted">{mt.join_code} · {mt.status}</div>
                </div>
                <ActionButton
                  size="icon-sm"
                  dataLabel={`desk-elearn-join-meeting-${mt.id}`}
                  onClick={() => navigate(`/elearn/meetings/${mt.id}`)}
                  aria-label={t("elearnJoinRoom", { defaultValue: "Join Meeting" })}
                  tooltip={t("elearnJoinRoom", { defaultValue: "Join Meeting" })}
                >
                  <Video className="h-3 w-3" aria-hidden="true" />
                </ActionButton>
              </div>
            ))}
          </div>
        </section>

        {/* Courses */}
        <section className="flex min-h-0 flex-col rounded-[20px] border border-md-outline-variant bg-md-surface-lowest p-3.5">
          <div className="mb-2 flex items-center justify-between border-b border-md-outline-variant pb-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <span>{t("elearnCourses", { defaultValue: "Courses" })}</span>
            </h3>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto">
            {(overview?.recent_courses || []).map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-foreground">{c.title}</div>
                  <div className="text-[11px] text-muted">
                    {c.lessons_count ?? 0} {t("lessons", { defaultValue: "steps" })} · {formatCurrency(c.effective_price ?? c.price ?? 0)}
                  </div>
                </div>
                <ActionButton
                  size="xs"
                  variant="secondary"
                  dataLabel={`desk-elearn-edit-course-${c.id}`}
                  onClick={() => navigate(`/elearn/courses/${c.id}/edit`)}
                >
                  {t("edit", { defaultValue: "Edit" })}
                </ActionButton>
              </div>
            ))}
          </div>
        </section>

        {/* Course Teacher Payouts */}
        <section className="flex min-h-0 flex-col rounded-[20px] border border-md-outline-variant bg-md-surface-lowest p-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant pb-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Wallet className="h-3.5 w-3.5 text-primary" />
              <span>{t("elearnCourseTeacherPayouts", { defaultValue: "Course Teacher Payouts" })}</span>
            </h3>
            <button
              type="button"
              data-label="desk-elearn-export-csv"
              disabled={isExporting}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Download className="h-3 w-3" />
              <span>CSV</span>
            </button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto">
            {payoutRows.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted">
                {t("noPendingPayouts", { defaultValue: "No course teacher payouts yet." })}
              </div>
            ) : (
              payoutRows.map((row) => (
                <div key={row.recipient_key} className="flex items-center justify-between gap-2 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-foreground">{row.recipient_name}</div>
                    <div className="font-mono-num text-[11px] text-muted">
                      {t("earned", { defaultValue: "Earned" })}: {formatCurrency(row.earned_total)} · {t("unpaidBalance", { defaultValue: "Due" })}:{" "}
                      <strong className="text-primary">{formatCurrency(row.unpaid_balance)}</strong>
                    </div>
                  </div>
                  {Number(row.unpaid_balance) > 0 ? (
                    <ActionButton
                      size="xs"
                      dataLabel={`desk-elearn-pay-payout-${row.recipient_key}`}
                      loading={settlingKey === row.recipient_key}
                      onClick={() => handleSettle(row)}
                    >
                      {t("pay", { defaultValue: "Pay" })}
                    </ActionButton>
                  ) : (
                    <StatusBadge tone="success">{t("paid", { defaultValue: "Paid" })}</StatusBadge>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default DeskELearnPortal;
