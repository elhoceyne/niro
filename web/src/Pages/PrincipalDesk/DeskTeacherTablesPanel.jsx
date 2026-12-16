import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Banknote,
  Bell,
  CalendarPlus,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  Percent,
  Phone,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  IconButton,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableEmptyRow,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/Components/UI/Primitives";
import api, { extractApiErrors } from "@/config/axios.js";
import { exportPayoutsCsv, settlePayout, voidPayout } from "@/services/payouts.js";
import { notifyDeskTeacher } from "@/services/principalDesk.js";
import { createException } from "@/services/sessions.js";
import { downloadCsvRows } from "@/utils/exportCsv.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateMonth, translateStatus } from "@/utils/i18nDynamic.js";

const PAYMENT_METHODS = ["cash", "bank_transfer", "ccp", "card"];

function formatDateTimeShort(value, locale) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
}

function formatPaymentMethodLabel(method, t) {
  const key = String(method || "cash").toLowerCase();
  if (key === "bank_transfer") return t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" });
  if (key === "ccp") return t("paymentMethodCcp", { defaultValue: "CCP / Postal" });
  if (key === "card") return t("paymentMethodCard", { defaultValue: "Card" });
  return t("paymentMethodCash", { defaultValue: "Cash" });
}

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function DeskTeacherTablesPanel({ teacher, allTeachers = [], onRefresh }) {
  const { t, i18n } = useTranslation();
  const dateLocale =
    i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";

  // Notify Teacher Dialog
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyTitle, setNotifyTitle] = useState("");
  const [notifyContent, setNotifyContent] = useState("");
  const [notifyType, setNotifyType] = useState("schedule_change");
  const [notifyFormError, setNotifyFormError] = useState("");
  const [isNotifying, setIsNotifying] = useState(false);

  // Session Action States
  const [sessionBusyId, setSessionBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [exceptionTarget, setExceptionTarget] = useState(null);
  const [exceptionDate, setExceptionDate] = useState(getTodayIsoDate());
  const [exceptionError, setExceptionError] = useState("");

  // Settle Payout Dialog
  const [settleOpen, setSettleOpen] = useState(false);
  const [onlyPassedPeriods, setOnlyPassedPeriods] = useState(true);
  const [selectedSourceIds, setSelectedSourceIds] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [payoutNotes, setPayoutNotes] = useState("");
  const [settleError, setSettleError] = useState("");
  const [isSettling, setIsSettling] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [voidingPayoutId, setVoidingPayoutId] = useState(null);

  const settlingRef = useRef(false);

  useEffect(() => {
    setNotifyOpen(false);
    setRejectTarget(null);
    setExceptionTarget(null);
    setSettleOpen(false);
  }, [teacher?.id]);

  const unpaidItems = useMemo(
    () => (Array.isArray(teacher?.unpaid_items) ? teacher.unpaid_items : []),
    [teacher?.unpaid_items]
  );
  const visibleUnpaidItems = useMemo(
    () =>
      onlyPassedPeriods
        ? unpaidItems.filter((item) => item?.is_passed_period !== false)
        : unpaidItems,
    [onlyPassedPeriods, unpaidItems]
  );
  const sessions = useMemo(
    () => (Array.isArray(teacher?.sessions) ? teacher.sessions : []),
    [teacher?.sessions]
  );
  const recentPayouts = useMemo(
    () => (Array.isArray(teacher?.recent_payouts) ? teacher.recent_payouts : []),
    [teacher?.recent_payouts]
  );

  const selectedUnpaidItems = useMemo(
    () => unpaidItems.filter((item) => selectedSourceIds.includes(item.source_id)),
    [selectedSourceIds, unpaidItems]
  );

  const selectedTotals = useMemo(
    () =>
      selectedUnpaidItems.reduce(
        (acc, item) => {
          acc.gross += Number(item?.gross_amount ?? 0);
          acc.payout += Number(item?.payout_amount ?? 0);
          return acc;
        },
        { gross: 0, payout: 0 }
      ),
    [selectedUnpaidItems]
  );

  const openNotifyDialog = () => {
    setNotifyTitle("");
    setNotifyContent("");
    setNotifyType("schedule_change");
    setNotifyFormError("");
    setNotifyOpen(true);
  };

  const handleSendNotification = async (e) => {
    e?.preventDefault();
    if (!teacher?.id || isNotifying) return;
    if (!notifyTitle.trim() || !notifyContent.trim()) {
      setNotifyFormError(
        t("deskNotifyValidationError", {
          defaultValue: "Notification title and message are required.",
        })
      );
      return;
    }

    setIsNotifying(true);
    setNotifyFormError("");
    try {
      await notifyDeskTeacher(teacher.id, {
        title: notifyTitle.trim(),
        content: notifyContent.trim(),
        type: notifyType,
      });
      notifySuccess(
        t("deskTeacherNotifiedSuccess", {
          defaultValue: "Notification sent to {{name}}.",
          name: teacher.name,
        })
      );
      setNotifyOpen(false);
      await onRefresh?.();
    } catch (err) {
      const msg = extractApiErrors(err).message;
      setNotifyFormError(msg);
      notifyError(msg);
    } finally {
      setIsNotifying(false);
    }
  };

  const handleApproveSession = async (sessionRow) => {
    if (!sessionRow?.session_id || sessionBusyId) return;
    setSessionBusyId(sessionRow.session_id);
    try {
      await api.post("/teachers/sessions/approve", {
        id: sessionRow.session_id,
        session_id: sessionRow.session_id,
      });
      notifySuccess(
        t("deskSessionApprovedSuccess", { defaultValue: "Session approved." })
      );
      await onRefresh?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSessionBusyId(null);
    }
  };

  const handleRejectSession = async (e) => {
    e?.preventDefault();
    if (!rejectTarget?.session_id || sessionBusyId) return;
    if (!rejectReason.trim()) {
      setRejectError(
        t("deskRejectReasonRequired", { defaultValue: "Please enter a rejection reason." })
      );
      return;
    }

    setSessionBusyId(rejectTarget.session_id);
    setRejectError("");
    try {
      await api.post("/teachers/sessions/reject", {
        id: rejectTarget.session_id,
        session_id: rejectTarget.session_id,
        explanation: rejectReason.trim(),
      });
      notifySuccess(
        t("deskSessionRejectedSuccess", { defaultValue: "Session marked as rejected." })
      );
      setRejectTarget(null);
      setRejectReason("");
      await onRefresh?.();
    } catch (err) {
      const msg = extractApiErrors(err).message;
      setRejectError(msg);
      notifyError(msg);
    } finally {
      setSessionBusyId(null);
    }
  };

  const handleAddException = async (e) => {
    e?.preventDefault();
    if (!exceptionTarget?.session_id || sessionBusyId) return;
    if (!exceptionDate) {
      setExceptionError(
        t("deskExceptionDateRequired", { defaultValue: "Please pick an exception date." })
      );
      return;
    }

    setSessionBusyId(exceptionTarget.session_id);
    setExceptionError("");
    try {
      await createException(exceptionTarget.session_id, { date: exceptionDate });
      notifySuccess(
        t("deskExceptionAddedSuccess", { defaultValue: "Session exception recorded." })
      );
      setExceptionTarget(null);
      await onRefresh?.();
    } catch (err) {
      const msg = extractApiErrors(err).message;
      setExceptionError(msg);
      notifyError(msg);
    } finally {
      setSessionBusyId(null);
    }
  };

  const openSettleDialog = useCallback(() => {
    const initialItems = onlyPassedPeriods
      ? unpaidItems.filter((i) => i?.is_passed_period !== false)
      : unpaidItems;
    setSelectedSourceIds(initialItems.map((i) => i.source_id));
    setPaymentMethod("cash");
    setPayoutNotes("");
    setSettleError("");
    setSettleOpen(true);
  }, [onlyPassedPeriods, unpaidItems]);

  const toggleItemSelection = (sourceId) => {
    setSelectedSourceIds((prev) =>
      prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId]
    );
  };

  const handleSettlePayout = async (e) => {
    e?.preventDefault();
    if (!teacher?.id || settlingRef.current) return;
    if (selectedUnpaidItems.length === 0 || selectedTotals.payout <= 0) {
      setSettleError(
        t("deskSelectPayoutItems", {
          defaultValue: "Select at least one unpaid item to settle.",
        })
      );
      return;
    }

    settlingRef.current = true;
    setIsSettling(true);
    setSettleError("");
    try {
      const res = await settlePayout({
        category: "group_teacher",
        recipient_key: teacher.recipient_key || `teacher:${teacher.id}`,
        recipient_type: "teacher",
        recipient_teacher_id: teacher.id,
        recipient_name: teacher.name,
        payment_method: paymentMethod,
        notes: payoutNotes.trim() || null,
        items: selectedUnpaidItems,
      });
      const created = res?.payout ?? res?.data ?? res ?? {};
      const refCode = created?.reference_code || "";
      notifySuccess(
        refCode
          ? t("payoutSettledSuccess", {
              defaultValue: "Payout settled successfully ({{reference}}).",
              reference: refCode,
            })
          : t("deskPayoutSettledPlain", { defaultValue: "Teacher payout settled successfully." })
      );
      setSettleOpen(false);
      await onRefresh?.();
    } catch (err) {
      const msg = extractApiErrors(err).message;
      setSettleError(msg);
      notifyError(msg);
    } finally {
      settlingRef.current = false;
      setIsSettling(false);
    }
  };

  const handleExportCsv = async () => {
    if (!teacher?.id || isExporting) return;
    setIsExporting(true);
    const filename = `teacher-${teacher.id}-payouts.csv`;
    try {
      await exportPayoutsCsv(
        { category: "group_teacher", teacher_id: teacher.id },
        filename
      );
      notifySuccess(t("deskPayoutsExported", { defaultValue: "Teacher payouts CSV exported." }));
    } catch {
      const headers = [
        t("referenceCode"),
        t("roleTeacher"),
        t("payoutAmount"),
        t("paymentMethod"),
        t("status"),
        t("paidAt"),
      ];
      const rows = recentPayouts.map((p) => [
        p.reference_code || "—",
        teacher.name || "—",
        Number(p.payout_amount ?? 0).toFixed(2),
        formatPaymentMethodLabel(p.payment_method, t),
        translateStatus(p.status || "paid"),
        formatDateTimeShort(p.paid_at, dateLocale),
      ]);
      downloadCsvRows(filename, headers, rows);
      notifySuccess(t("deskPayoutsExported", { defaultValue: "Teacher payouts CSV exported." }));
    } finally {
      setIsExporting(false);
    }
  };

  const handleVoidPayout = async (payout) => {
    if (!payout?.id || payout.status === "voided" || voidingPayoutId) return;
    const confirmed = await confirmAction({
      title: t("voidPayoutConfirmTitle"),
      text: t("voidPayoutConfirmText"),
      confirmText: t("voidPayout"),
      cancelText: t("cancel"),
      tone: "danger",
    });
    if (!confirmed) return;

    setVoidingPayoutId(payout.id);
    try {
      await voidPayout(payout.id);
      notifySuccess(t("payoutVoidedSuccess"));
      await onRefresh?.();
    } catch (err) {
      const { message } = extractApiErrors(
        err,
        t("unexpectedError", { defaultValue: "An unexpected error occurred." })
      );
      notifyError(message);
    } finally {
      setVoidingPayoutId(null);
    }
  };

  if (!teacher) {
    return (
      <div
        data-label="desk-teacher-empty-panel"
        className="flex h-full min-h-0 flex-col items-center justify-center rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6"
      >
        <EmptyState
          title={t("deskNoTeacherSelectedTitle", { defaultValue: "No teacher selected" })}
          description={t("deskNoTeacherSelectedDesc", {
            defaultValue:
              allTeachers.length > 0
                ? "Select a teacher from the directory to review sessions, schedule changes, and salary payouts."
                : "No teachers found for the current school or department filter.",
          })}
          className="w-full max-w-md border-none bg-transparent py-6"
        />
      </div>
    );
  }

  const plannedAmount = Number(
    onlyPassedPeriods
      ? teacher.passed_unpaid_balance ?? teacher.planned_next_payout ?? 0
      : teacher.planned_next_payout ?? 0
  );
  const inProgressAmount = Number(teacher.in_progress_balance ?? 0);
  const caseBreakdown = teacher.case_breakdown || null;
  const canSettle = plannedAmount > 0 && visibleUnpaidItems.length > 0;

  return (
    <SafeBoundary
      title={t("deskTeacherPanelError", { defaultValue: "Unable to render teacher operations panel" })}
      onReset={onRefresh}
    >
      {/* Notify Teacher Dialog */}
      <Dialog
        open={notifyOpen}
        onClose={() => !isNotifying && setNotifyOpen(false)}
        size="md"
        dataLabel="desk-notify-teacher-dialog"
        title={t("deskNotifyTeacherTitle", { defaultValue: "Notify Teacher" })}
        subtitle={teacher.name}
        closeLabel={t("close")}
      >
        <form onSubmit={handleSendNotification} className="space-y-4">
          <FormErrorBanner message={notifyFormError} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="desk-notify-title" className="mb-1 block text-xs font-medium text-foreground">
                {t("title")}
              </label>
              <input
                id="desk-notify-title"
                data-label="desk-notify-title"
                type="text"
                value={notifyTitle}
                onChange={(e) => setNotifyTitle(e.target.value)}
                placeholder={t("deskNotifyTitlePlaceholder", {
                  defaultValue: "e.g. Room change for today",
                })}
                className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
            </div>

            <div>
              <label htmlFor="desk-notify-type" className="mb-1 block text-xs font-medium text-foreground">
                {t("type")}
              </label>
              <select
                id="desk-notify-type"
                data-label="desk-notify-type"
                value={notifyType}
                onChange={(e) => setNotifyType(e.target.value)}
                className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              >
                <option value="schedule_change">
                  {t("deskNotifyTypeSchedule", { defaultValue: "Schedule Change" })}
                </option>
                <option value="payout_notice">
                  {t("deskNotifyTypePayout", { defaultValue: "Payout Notice" })}
                </option>
                <option value="urgent">
                  {t("deskNotifyTypeUrgent", { defaultValue: "Urgent Alert" })}
                </option>
                <option value="general">
                  {t("deskNotifyTypeGeneral", { defaultValue: "General" })}
                </option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="desk-notify-content" className="mb-1 block text-xs font-medium text-foreground">
              {t("deskMessageLabel", { defaultValue: "Message" })}
            </label>
            <textarea
              id="desk-notify-content"
              data-label="desk-notify-content"
              rows={4}
              value={notifyContent}
              onChange={(e) => setNotifyContent(e.target.value)}
              placeholder={t("deskNotifyContentPlaceholder", {
                defaultValue: "Write clear instructions for the teacher...",
              })}
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <ActionButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setNotifyOpen(false)}
              disabled={isNotifying}
            >
              {t("cancel")}
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              size="md"
              dataLabel="desk-send-teacher-notification"
              loading={isNotifying}
              loadingText={t("saving")}
            >
              <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("deskSendNotification", { defaultValue: "Send Notification" })}</span>
            </ActionButton>
          </div>
        </form>
      </Dialog>

      {/* Reject Session Dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        onClose={() => !sessionBusyId && setRejectTarget(null)}
        size="sm"
        dataLabel="desk-reject-session-dialog"
        title={t("deskRejectSessionTitle", { defaultValue: "Reject Session" })}
        subtitle={rejectTarget?.group_name || rejectTarget?.module}
        closeLabel={t("close")}
      >
        <form onSubmit={handleRejectSession} className="space-y-4">
          <FormErrorBanner message={rejectError} />
          <div>
            <label htmlFor="desk-reject-reason" className="mb-1 block text-xs font-medium text-foreground">
              {t("deskRejectReasonLabel", { defaultValue: "Explanation" })}
            </label>
            <textarea
              id="desk-reject-reason"
              data-label="desk-reject-reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={t("deskRejectReasonPlaceholder", {
                defaultValue: "Reason for rejecting or rescheduling...",
              })}
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setRejectTarget(null)}
              disabled={Boolean(sessionBusyId)}
            >
              {t("cancel")}
            </ActionButton>
            <ActionButton
              type="submit"
              variant="danger"
              size="md"
              dataLabel="desk-confirm-reject-session"
              loading={Boolean(sessionBusyId)}
            >
              {t("deskRejectBtn", { defaultValue: "Reject" })}
            </ActionButton>
          </div>
        </form>
      </Dialog>

      {/* Add Exception Dialog */}
      <Dialog
        open={Boolean(exceptionTarget)}
        onClose={() => !sessionBusyId && setExceptionTarget(null)}
        size="sm"
        dataLabel="desk-add-exception-dialog"
        title={t("deskAddExceptionTitle", { defaultValue: "Add Schedule Exception" })}
        subtitle={exceptionTarget?.group_name || exceptionTarget?.module}
        closeLabel={t("close")}
      >
        <form onSubmit={handleAddException} className="space-y-4">
          <FormErrorBanner message={exceptionError} />
          <div>
            <label htmlFor="desk-exception-date" className="mb-1 block text-xs font-medium text-foreground">
              {t("date")}
            </label>
            <input
              id="desk-exception-date"
              data-label="desk-exception-date"
              type="date"
              value={exceptionDate}
              onChange={(e) => setExceptionDate(e.target.value)}
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setExceptionTarget(null)}
              disabled={Boolean(sessionBusyId)}
            >
              {t("cancel")}
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              size="md"
              dataLabel="desk-confirm-add-exception"
              loading={Boolean(sessionBusyId)}
            >
              {t("deskConfirmExceptionBtn", { defaultValue: "Add exception" })}
            </ActionButton>
          </div>
        </form>
      </Dialog>

      {/* Settle Teacher Payout Dialog */}
      <Dialog
        open={settleOpen}
        onClose={() => !isSettling && setSettleOpen(false)}
        size="lg"
        dataLabel="desk-settle-teacher-payout-dialog"
        title={t("payoutSettleDialogTitle", { defaultValue: "Settle Teacher Payout" })}
        subtitle={teacher.name}
        closeLabel={t("close")}
      >
        <form onSubmit={handleSettlePayout} className="space-y-4">
          <FormErrorBanner message={settleError} />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-foreground">
                  {t("deskUnpaidItemsLabel", {
                    defaultValue: "Planned Payout Items ({{count}})",
                    count: visibleUnpaidItems.length,
                  })}
                </span>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted">
                  <input
                    type="checkbox"
                    checked={onlyPassedPeriods}
                    data-label="desk-teacher-passed-periods-toggle"
                    onChange={(e) => {
                      const next = e.target.checked;
                      setOnlyPassedPeriods(next);
                      const pool = next
                        ? unpaidItems.filter((i) => i?.is_passed_period !== false)
                        : unpaidItems;
                      setSelectedSourceIds(pool.map((i) => i.source_id));
                    }}
                    className="h-3.5 w-3.5 rounded border-md-outline-variant text-primary"
                  />
                  <span>{t("passedPeriodsOnly", { defaultValue: "Passed periods only" })}</span>
                </label>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSourceIds(visibleUnpaidItems.map((i) => i.source_id))}
                  className="font-medium text-primary hover:underline"
                >
                  {t("selectAllItems", { defaultValue: "Select all" })}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSourceIds([])}
                  className="font-medium text-muted hover:underline"
                >
                  {t("clearSelection", { defaultValue: "Clear" })}
                </button>
              </div>
            </div>

            <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-[20px] border border-md-outline-variant bg-md-surface-lowest">
              {visibleUnpaidItems.map((item) => {
                const checked = selectedSourceIds.includes(item.source_id);
                return (
                  <label
                    key={item.source_id}
                    className="flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-md-surface-low"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        data-label={`desk-payout-item-${item.source_id}`}
                        onChange={() => toggleItemSelection(item.source_id)}
                        className="h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate font-medium text-foreground">
                          <span className="truncate">
                            {item.group_name || t("group", { defaultValue: "Group" })}
                            {item.student_name ? ` — ${item.student_name}` : ""}
                          </span>
                          {item.is_passed_period === false && (
                            <StatusBadge tone="neutral" className="text-[10px]">
                              {t("deskUnpaidInProgressBadge", { defaultValue: "In progress" })}
                            </StatusBadge>
                          )}
                        </div>
                        <div className="text-[11px] text-muted">
                          {item.month ? translateMonth(item.month) : "—"} ·{" "}
                          {t("grossCollected")}: {formatCurrency(item.gross_amount ?? 0, "DZD")}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 font-semibold text-primary">
                      {formatCurrency(item.payout_amount ?? 0, "DZD")}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-foreground">
                {t("paymentMethod")}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    data-label={`desk-teacher-method-${method}`}
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      paymentMethod === method
                        ? "border-primary/40 bg-md-secondary-container text-md-on-secondary-container"
                        : "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
                    }`}
                  >
                    {formatPaymentMethodLabel(method, t)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="desk-teacher-payout-notes" className="mb-1.5 block text-xs font-medium text-foreground">
                {t("notes")}
              </label>
              <input
                id="desk-teacher-payout-notes"
                data-label="desk-teacher-payout-notes"
                type="text"
                value={payoutNotes}
                onChange={(e) => setPayoutNotes(e.target.value)}
                placeholder={t("payoutNotesPlaceholder", {
                  defaultValue: "Receipt note or transfer reference...",
                })}
                className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
            <div>
              <div className="text-[11px] text-muted">
                {t("deskSelectedItemsGross", {
                  defaultValue: "{{count}} items · Gross {{gross}}",
                  count: selectedUnpaidItems.length,
                  gross: formatCurrency(selectedTotals.gross, "DZD"),
                })}
              </div>
              <div className="font-mono-num text-base font-bold text-primary">
                {formatCurrency(selectedTotals.payout, "DZD")}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setSettleOpen(false)}
                disabled={isSettling}
              >
                {t("cancel")}
              </ActionButton>
              <ActionButton
                type="submit"
                variant="primary"
                size="md"
                dataLabel="desk-confirm-settle-teacher-payout"
                loading={isSettling}
                loadingText={t("saving")}
                disabled={selectedUnpaidItems.length === 0 || selectedTotals.payout <= 0}
              >
                <Banknote className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("settlePayout")}</span>
              </ActionButton>
            </div>
          </div>
        </form>
      </Dialog>

      <div
        data-label="desk-teacher-tables-panel"
        className="flex h-full min-h-0 flex-col gap-3 lg:overflow-hidden"
      >
        {/* Header Strip */}
        <div className="shrink-0 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display truncate text-base font-semibold text-foreground">
                  {teacher.name}
                </h2>
                {teacher.modules ? (
                  <StatusBadge tone="primary">
                    <GraduationCap className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{teacher.modules}</span>
                  </StatusBadge>
                ) : null}
                <StatusBadge tone="info" className="font-mono-num">
                  <Percent className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{Number(teacher.percentage ?? 0)}%</span>
                </StatusBadge>
                {teacher.phone ? (
                  <span className="font-mono-num inline-flex items-center gap-1 text-xs text-muted">
                    <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{teacher.phone}</span>
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <StatusBadge tone="neutral" className="font-mono-num">
                  {t("earnedTotal")}: {formatCurrency(teacher.earned_total ?? 0, "DZD")}
                </StatusBadge>
                <StatusBadge tone="success" className="font-mono-num">
                  {t("alreadyPaid")}: {formatCurrency(teacher.already_paid ?? 0, "DZD")}
                </StatusBadge>
                <StatusBadge
                  tone={plannedAmount > 0 ? "warning" : "success"}
                  className="font-mono-num"
                >
                  {t("deskPlannedNextPayout", { defaultValue: "Planned Next Payout" })}:{" "}
                  {formatCurrency(plannedAmount, "DZD")}
                </StatusBadge>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                dataLabel="desk-notify-teacher-btn"
                onClick={openNotifyDialog}
              >
                <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("deskNotifyTeacherBtn", { defaultValue: "Notify Teacher" })}</span>
              </ActionButton>
            </div>
          </div>
        </div>

        {/* Top Table: Teacher Sessions, Attendance & Schedule Changes */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/60 px-4 py-2">
            <div className="min-w-0">
              <h3 className="truncate text-xs font-semibold text-foreground">
                {t("deskTeacherSessionsTitle", {
                  defaultValue: "Teacher Sessions, Attendance & Schedule Changes",
                })}
              </h3>
            </div>
            <StatusBadge tone="neutral" className="font-mono-num shrink-0">
              {t("deskConductedRatio", {
                defaultValue: "{{conducted}} conducted · {{total}} scheduled",
                conducted: teacher.sessions_conducted ?? 0,
                total: sessions.length,
              })}
            </StatusBadge>
          </div>

          <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
            <Table className="w-full min-w-[560px] table-fixed" data-label="desk-teacher-sessions-table">
              <TableHead className="sticky top-0 z-10">
                <TableRow tone="group">
                  <TableHeaderCell className="w-[34%] px-3 py-2">
                    {t("deskGroupModuleCol", { defaultValue: "Group · Module" })}
                  </TableHeaderCell>
                  <TableHeaderCell className="w-[30%] px-3 py-2">
                    {t("deskRoomScheduleCol", { defaultValue: "Room · Schedule" })}
                  </TableHeaderCell>
                  <TableHeaderCell className="w-[14%] px-3 py-2">
                    {t("deskExceptionsCol", { defaultValue: "Exceptions" })}
                  </TableHeaderCell>
                  <TableHeaderCell align="end" className="w-[22%] px-3 py-2">
                    {t("commonActions")}
                  </TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sessions.length === 0 ? (
                  <TableEmptyRow colSpan={4}>
                    {t("deskNoTeacherSessions", {
                      defaultValue: "No scheduled sessions assigned to this teacher.",
                    })}
                  </TableEmptyRow>
                ) : (
                  sessions.map((s) => {
                    const isBusy = sessionBusyId === s.session_id;
                    return (
                      <TableRow key={s.session_id}>
                        <TableCell nowrap={false} className="px-3 py-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-foreground">
                              {s.group_name || s.module || "—"}
                            </div>
                            <div className="flex items-center gap-1.5 truncate text-[11px] text-muted">
                              <span className="truncate">{s.module || "—"}</span>
                              {s.status ? (
                                <StatusBadge tone="neutral" className="px-1.5 py-0 text-[10px]">
                                  {translateStatus(s.status)}
                                </StatusBadge>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell nowrap={false} className="px-3 py-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs text-foreground">
                              {s.classroom || t("deskNoClassroom", { defaultValue: "Room TBD" })}
                              {s.repeating ? ` · ${s.repeating}` : ""}
                            </div>
                            <div className="font-mono-num truncate text-[11px] text-muted">
                              {formatDateTimeShort(s.starts_at, dateLocale)}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="px-3 py-2">
                          <StatusBadge
                            tone={Number(s.exceptions_count ?? 0) > 0 ? "warning" : "neutral"}
                            className="font-mono-num"
                          >
                            {Number(s.exceptions_count ?? 0)}
                          </StatusBadge>
                        </TableCell>

                        <TableCell align="end" className="px-3 py-2">
                          <div className="inline-flex items-center justify-end gap-1">
                            <IconButton
                              tone="success"
                              size="sm"
                              loading={isBusy}
                              disabled={Boolean(sessionBusyId)}
                              dataLabel={`desk-approve-session-${s.session_id}`}
                              aria-label={t("deskApproveSession", { defaultValue: "Approve session" })}
                              onClick={() => handleApproveSession(s)}
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              tone="danger"
                              size="sm"
                              disabled={Boolean(sessionBusyId)}
                              dataLabel={`desk-reject-session-${s.session_id}`}
                              aria-label={t("deskRejectSession", { defaultValue: "Reject session" })}
                              onClick={() => {
                                setRejectTarget(s);
                                setRejectReason("");
                                setRejectError("");
                              }}
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              tone="warning"
                              size="sm"
                              disabled={Boolean(sessionBusyId)}
                              dataLabel={`desk-exception-session-${s.session_id}`}
                              aria-label={t("deskAddExceptionAction", { defaultValue: "Add exception" })}
                              onClick={() => {
                                setExceptionTarget(s);
                                setExceptionDate(getTodayIsoDate());
                                setExceptionError("");
                              }}
                            >
                              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Bottom Table: Salary Payouts & Planned Next Payouts */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/60 px-4 py-2">
            <div className="min-w-0">
              <h3 className="truncate text-xs font-semibold text-foreground">
                {t("deskTeacherPayoutsTitle", {
                  defaultValue: "Teacher Salary Payouts & Planned Next Payouts",
                })}
              </h3>
              <p className="font-mono-num truncate text-[11px] text-muted">
                {t("deskPlannedSummaryLine", {
                  defaultValue: "{{count}} unpaid items · Planned: {{amount}}",
                  count: visibleUnpaidItems.length,
                  amount: formatCurrency(plannedAmount, "DZD"),
                })}
                {inProgressAmount > 0 && (
                  <>
                    {" · "}
                    {t("inProgressBalance", { defaultValue: "In progress" })}:{" "}
                    {formatCurrency(inProgressAmount, "DZD")}
                  </>
                )}
              </p>
              {caseBreakdown && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                  <label className="inline-flex cursor-pointer items-center gap-1">
                    <input
                      type="checkbox"
                      checked={onlyPassedPeriods}
                      data-label="desk-teacher-card-passed-only"
                      onChange={(e) => setOnlyPassedPeriods(e.target.checked)}
                      className="h-3 w-3 rounded border-md-outline-variant text-primary"
                    />
                    <span>{t("passedPeriodsOnly", { defaultValue: "Passed periods only" })}</span>
                  </label>
                  <span>· paid:{caseBreakdown.paid_full ?? 0}</span>
                  <span>· partial:{caseBreakdown.partial ?? 0}</span>
                  <span>· waived:{caseBreakdown.client_excluded ?? 0}</span>
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <ActionButton
                type="button"
                variant="outline"
                size="xs"
                dataLabel="desk-export-teacher-payouts"
                loading={isExporting}
                onClick={handleExportCsv}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("payoutExportExcelCsv", { defaultValue: "Export Excel / CSV" })}</span>
              </ActionButton>
              <ActionButton
                type="button"
                variant={canSettle ? "primary" : "secondary"}
                size="xs"
                dataLabel="desk-settle-teacher-payout-btn"
                disabled={!canSettle || isSettling}
                onClick={openSettleDialog}
              >
                <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("settlePayout")}</span>
              </ActionButton>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
            <Table className="w-full min-w-[600px] table-fixed" data-label="desk-teacher-payouts-table">
              <TableHead className="sticky top-0 z-10">
                <TableRow tone="group">
                  <TableHeaderCell className="w-[22%] px-3 py-2">
                    {t("referenceCode")}
                  </TableHeaderCell>
                  <TableHeaderCell className="w-[20%] px-3 py-2">
                    {t("payoutAmount")}
                  </TableHeaderCell>
                  <TableHeaderCell className="w-[16%] px-3 py-2">
                    {t("paymentMethod")}
                  </TableHeaderCell>
                  <TableHeaderCell className="w-[14%] px-3 py-2">
                    {t("status")}
                  </TableHeaderCell>
                  <TableHeaderCell className="w-[16%] px-3 py-2">
                    {t("paidAt")}
                  </TableHeaderCell>
                  <TableHeaderCell align="end" className="w-[12%] px-3 py-2">
                    {t("commonActions")}
                  </TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {recentPayouts.length === 0 ? (
                  <TableEmptyRow colSpan={6}>
                    {canSettle
                      ? t("deskNoSettledPayoutsYetPending", {
                          defaultValue:
                            "No settled payouts yet — click Settle Payout above to pay the planned balance.",
                        })
                      : t("payoutHistoryEmpty", { defaultValue: "No payouts recorded yet." })}
                  </TableEmptyRow>
                ) : (
                  recentPayouts.map((payout) => (
                    <TableRow key={payout.id || payout.reference_code}>
                      <TableCell className="px-3 py-2">
                        <StatusBadge tone="primary" className="font-mono-num max-w-full truncate">
                          {payout.reference_code || "—"}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="font-mono-num px-3 py-2 text-xs font-semibold text-foreground">
                        {formatCurrency(payout.payout_amount ?? 0, "DZD")}
                      </TableCell>
                      <TableCell className="px-3 py-2 text-xs text-muted">
                        <span className="truncate">
                          {formatPaymentMethodLabel(payout.payment_method, t)}
                        </span>
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <StatusBadge
                          tone={payout.status === "voided" ? "danger" : "success"}
                        >
                          {payout.status === "voided" ? (
                            <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          <span>{translateStatus(payout.status || "paid")}</span>
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="font-mono-num px-3 py-2 text-[11px] text-muted">
                        {formatDateTimeShort(payout.paid_at, dateLocale)}
                      </TableCell>
                      <TableCell align="end" className="px-3 py-2">
                        {payout.id && payout.status !== "voided" ? (
                          <IconButton
                            tone="danger"
                            size="sm"
                            aria-label={t("voidPayout")}
                            dataLabel={`desk-void-teacher-payout-${payout.id}`}
                            loading={voidingPayoutId === payout.id}
                            disabled={voidingPayoutId !== null}
                            onClick={() => handleVoidPayout(payout)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          </IconButton>
                        ) : (
                          <span className="text-[11px] text-muted">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </SafeBoundary>
  );
}

export default DeskTeacherTablesPanel;
