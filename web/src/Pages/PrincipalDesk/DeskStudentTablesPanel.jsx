import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Ban,
  CalendarCheck2,
  CreditCard,
  Layers,
  Receipt,
} from "lucide-react";
import { ActionButton, FormErrorBanner, TableSkeleton } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { EmptyState, SegmentedTabs, StatusBadge } from "@/Components/UI/Primitives";
import { SessionPriceStepper } from "@/Components/UI/SessionPriceStepper";
import { extractApiErrors } from "@/config/axios.js";
import { GroupPayModal } from "@/Pages/PrincipalDesk/GroupPayModal";
import { stopStudentGroupWithSettlement } from "@/services/principalDesk.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  formatCurrency,
  translateMonth,
  translateStatus,
} from "@/utils/i18nDynamic.js";

function formatShortDate(value) {
  if (!value) return "—";
  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) return str;
  return date.toISOString().slice(0, 10);
}

function formatDateTime(value) {
  if (!value) return "—";
  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(str)) {
    return `${str.slice(0, 10)} ${str.slice(11, 16)}`;
  }
  return formatShortDate(str);
}

export function DeskStudentTablesPanel({
  summary,
  isLoading = false,
  onRefresh,
  onRefreshStudent,
  onRefreshOverview,
}) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("monthly");
  const [stoppingGroupId, setStoppingGroupId] = useState(null);
  const [payingGroup, setPayingGroup] = useState(null);
  const [stopDialogGroup, setStopDialogGroup] = useState(null);
  const [stopMode, setStopMode] = useState("keep_debt");
  const [stopMethod, setStopMethod] = useState("cash");
  const [stopPartialAmount, setStopPartialAmount] = useState("0");
  const [stopReason, setStopReason] = useState("");
  const [stopBearer, setStopBearer] = useState("both");
  const [stopError, setStopError] = useState("");

  const student = summary?.student || null;
  const wallet = summary?.wallet || null;
  const groups = useMemo(() => summary?.groups ?? [], [summary?.groups]);
  const monthlyPayments = useMemo(
    () => summary?.monthly_payments ?? [],
    [summary?.monthly_payments]
  );
  const checkouts = useMemo(() => summary?.checkouts ?? [], [summary?.checkouts]);
  const recentPresences = useMemo(
    () => summary?.recent_presences ?? [],
    [summary?.recent_presences]
  );

  useEffect(() => {
    setPayingGroup(null);
    setStopDialogGroup(null);
    setStopError("");
  }, [student?.id]);

  const triggerRefresh = async () => {
    await Promise.all([
      onRefresh?.(),
      onRefreshStudent?.(),
      onRefreshOverview?.(),
    ]);
  };

  const openStopDialog = (group) => {
    setStopDialogGroup(group);
    const groupDebt = Number(group?.debt ?? 0);
    setStopMode(groupDebt > 0 ? "pay_full" : "keep_debt");
    setStopMethod("cash");
    setStopPartialAmount(String(groupDebt));
    setStopReason("");
    setStopBearer("both");
    setStopError("");
  };

  const handleConfirmStop = async (e) => {
    e.preventDefault();
    if (!student?.id || !stopDialogGroup?.id || stoppingGroupId) return;

    const partialAmount = Number(stopPartialAmount || 0);
    if (stopMode === "pay_partial" && (!Number.isFinite(partialAmount) || partialAmount <= 0)) {
      const msg = t("deskStopPartialAmountRequired", {
        defaultValue: "Enter a partial payment amount greater than 0.",
      });
      setStopError(msg);
      notifyError(msg);
      return;
    }

    setStopError("");
    setStoppingGroupId(stopDialogGroup.id);
    try {
      await stopStudentGroupWithSettlement(student.id, stopDialogGroup.id, {
        stop_settlement_mode: stopMode,
        payment_method: stopMethod,
        partial_amount: stopMode === "pay_partial" ? partialAmount : undefined,
        discount_bearer: stopBearer,
        discount_reason: stopReason.trim() || undefined,
      });
      notifySuccess(
        t("deskGroupStoppedSuccess", { defaultValue: "Group subscription stopped." })
      );
      setStopDialogGroup(null);
      await triggerRefresh();
    } catch (err) {
      const msg = extractApiErrors(err).message;
      setStopError(msg);
      notifyError(msg);
    } finally {
      setStoppingGroupId(null);
    }
  };

  const tabItems = useMemo(
    () => [
      {
        id: "monthly",
        label: `${t("deskTabMonthlyPayments", { defaultValue: "Monthly Payments" })} (${monthlyPayments.length})`,
        icon: CreditCard,
        dataLabel: "desk-tab-monthly-payments",
      },
      {
        id: "checkouts",
        label: `${t("deskTabCheckoutsHistory", { defaultValue: "Checkouts History" })} (${checkouts.length})`,
        icon: Receipt,
        dataLabel: "desk-tab-checkouts-history",
      },
      {
        id: "attendance",
        label: `${t("deskTabAttendanceLog", { defaultValue: "Attendance Log" })} (${recentPresences.length})`,
        icon: CalendarCheck2,
        dataLabel: "desk-tab-attendance-log",
      },
    ],
    [checkouts.length, monthlyPayments.length, recentPresences.length, t]
  );

  if (isLoading && !student) {
    return (
      <div
        data-label="desk-student-tables-loading"
        className="min-h-0 flex-1 flex flex-col gap-3"
      >
        <div className="min-h-0 flex-[48] flex flex-col overflow-hidden rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-3">
          <TableSkeleton rows={4} columns={5} compact bare />
        </div>
        <div className="min-h-0 flex-[52] flex flex-col overflow-hidden rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-3">
          <TableSkeleton rows={4} columns={5} compact bare />
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div
        data-label="desk-student-tables-empty"
        className="min-h-0 flex-1 flex flex-col justify-center"
      >
        <EmptyState
          title={t("deskNoStudentSelectedTitle", { defaultValue: "No student selected" })}
          description={t("deskNoStudentSelectedHint", {
            defaultValue:
              "Choose a student from the directory or session roster to inspect groups, wallet, and payment history.",
          })}
        />
      </div>
    );
  }

  return (
    <div
      data-label="desk-student-tables-panel"
      className="min-h-0 flex-1 flex flex-col gap-3"
    >
      {/* Top Section (~48% height): Enrolled Groups — Attendance & Payment Status */}
      <section
        data-label="desk-enrolled-groups-section"
        className="min-h-0 flex-[48] flex flex-col overflow-hidden rounded-[22px] border border-md-outline-variant bg-md-surface-lowest"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/65 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <Layers className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <h3 className="truncate text-xs font-semibold text-foreground">
              {t("deskEnrolledGroupsTitle", {
                defaultValue: "Enrolled Groups — Attendance & Payment",
              })}
            </h3>
          </div>
          <StatusBadge tone="primary" className="font-mono-num shrink-0">
            {groups.length}
          </StatusBadge>
        </div>

        <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
          {groups.length === 0 ? (
            <div className="flex h-full min-h-[120px] items-center justify-center px-4 py-6 text-center text-xs text-muted">
              {t("deskNoEnrolledGroups", {
                defaultValue: "This student is not enrolled in any groups yet.",
              })}
            </div>
          ) : (
            <table
              data-label="desk-enrolled-groups-table"
              className="w-full min-w-[580px] table-fixed border-collapse text-start text-xs"
            >
              <colgroup>
                <col className="w-[26%]" />
                <col className="w-[18%]" />
                <col className="w-[16%]" />
                <col className="w-[20%]" />
                <col className="w-[20%]" />
              </colgroup>
              <thead className="sticky top-0 z-10 border-b border-md-outline-variant bg-md-surface-container text-[11px] font-medium text-muted">
                <tr>
                  <th className="px-3 py-2 text-start">
                    {t("deskColGroupLevel", { defaultValue: "Group / Level" })}
                  </th>
                  <th className="px-3 py-2 text-start">
                    {t("deskColTeacher", { defaultValue: "Teacher" })}
                  </th>
                  <th className="px-3 py-2 text-start">
                    {t("deskColAttendance", { defaultValue: "Attendance" })}
                  </th>
                  <th className="px-3 py-2 text-start">
                    {t("deskColPaymentDebt", { defaultValue: "Payment / Debt" })}
                  </th>
                  <th className="px-3 py-2 text-end">
                    {t("deskColActions", { defaultValue: "Actions" })}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-md-outline-variant">
                {groups.map((g) => {
                  const present = Number(g.attendance_present ?? 0);
                  const total = Number(g.attendance_total ?? 0);
                  const pct = total > 0 ? Math.round((present / total) * 100) : null;
                  const debt = Number(g.debt ?? 0);
                  const isStopped = g.status === "stopped";
                  const pctTone =
                    pct === null
                      ? "neutral"
                      : pct >= 75
                        ? "success"
                        : pct >= 50
                          ? "warning"
                          : "danger";

                  return (
                    <tr
                      key={g.id}
                      className={`transition-colors ${
                        isStopped
                          ? "bg-md-surface-low/50 opacity-75"
                          : "bg-md-surface-lowest hover:bg-md-surface-low"
                      }`}
                    >
                      <td className="px-3 py-2 align-middle">
                        <div
                          className="truncate font-medium text-foreground"
                          title={g.name || g.module}
                        >
                          {g.name || g.module}
                        </div>
                        <div
                          className="truncate text-[10px] text-muted"
                          title={g.level_label || g.module}
                        >
                          {g.level_label || g.module || "—"}
                          {g.billing_interval && g.billing_interval !== "monthly" ? (
                            <span className="ms-1 rounded bg-md-surface-container px-1 py-0 text-[9px] text-primary">
                              {g.billing_interval}
                              {Number(g.billing_interval_count) > 1 ? ` x${g.billing_interval_count}` : ""}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-2 align-middle">
                        <div className="truncate text-foreground" title={g.teacher_name}>
                          {g.teacher_name || "—"}
                        </div>
                      </td>
                      <td className="px-3 py-2 align-middle">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-foreground">
                            {present}/{total}
                          </span>
                          <StatusBadge tone={pctTone} className="font-mono-num px-1.5 py-0 text-[10px]">
                            {pct !== null ? `${pct}%` : "—"}
                          </StatusBadge>
                        </div>
                      </td>
                      <td className="px-3 py-2 align-middle">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {debt > 0 ? (
                            <>
                              <span className="font-mono-num font-medium text-danger">
                                {formatCurrency(debt, "DZD")}
                              </span>
                              <StatusBadge tone="danger" className="px-1.5 py-0 text-[10px]">
                                {t("deskInDebt", { defaultValue: "In Debt" })}
                              </StatusBadge>
                            </>
                          ) : (
                            <>
                              <span className="font-mono-num text-foreground">
                                {formatCurrency(g.price_per_month ?? 0, "DZD")}
                              </span>
                              <StatusBadge tone="success" className="px-1.5 py-0 text-[10px]">
                                {translateStatus("paid")}
                              </StatusBadge>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-end align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          {(!isStopped || debt > 0) && (
                            <ActionButton
                              type="button"
                              variant="primary"
                              size="xs"
                              dataLabel={`desk-pay-group-${g.id}`}
                              onClick={() => setPayingGroup(g)}
                              className="h-6 px-2 text-[11px]"
                            >
                              <CreditCard className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{t("pay", { defaultValue: "Pay" })}</span>
                            </ActionButton>
                          )}
                          {isStopped ? (
                            <StatusBadge tone="neutral" className="px-1.5 py-0 text-[10px]">
                              {translateStatus("stopped")}
                            </StatusBadge>
                          ) : (
                            <ActionButton
                              type="button"
                              variant="danger-subtle"
                              size="xs"
                              loading={stoppingGroupId === g.id}
                              dataLabel={`desk-stop-group-${g.id}`}
                              onClick={() => openStopDialog(g)}
                              className="h-6 px-2 text-[11px]"
                            >
                              <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{t("deskStopShort", { defaultValue: "Stop" })}</span>
                            </ActionButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Bottom Section (~52% height): Tabbed History Tables */}
      <section
        data-label="desk-history-tables-section"
        className="min-h-0 flex-[52] flex flex-col overflow-hidden rounded-[22px] border border-md-outline-variant bg-md-surface-lowest"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/65 px-3.5 py-2">
          <SegmentedTabs
            items={tabItems}
            activeId={activeTab}
            onChange={setActiveTab}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
          {activeTab === "monthly" ? (
            monthlyPayments.length === 0 ? (
              <div className="flex h-full min-h-[120px] items-center justify-center px-4 py-6 text-center text-xs text-muted">
                {t("deskNoMonthlyPayments", {
                  defaultValue: "No monthly payment records yet.",
                })}
              </div>
            ) : (
              <table
                data-label="desk-monthly-payments-table"
                className="w-full min-w-[560px] table-fixed border-collapse text-start text-xs"
              >
                <colgroup>
                  <col className="w-[18%]" />
                  <col className="w-[12%]" />
                  <col className="w-[18%]" />
                  <col className="w-[18%]" />
                  <col className="w-[18%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead className="sticky top-0 z-10 border-b border-md-outline-variant bg-md-surface-container text-[11px] font-medium text-muted">
                  <tr>
                    <th className="px-3 py-2 text-start">
                      {t("deskColMonth", { defaultValue: "Month" })}
                    </th>
                    <th className="px-3 py-2 text-center">
                      {t("deskColGroupsCount", { defaultValue: "Groups" })}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {t("deskColDue", { defaultValue: "Due" })}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {t("deskColPaid", { defaultValue: "Paid" })}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {t("deskColRemaining", { defaultValue: "Remaining" })}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {t("deskColStatus", { defaultValue: "Status" })}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-md-outline-variant">
                  {monthlyPayments.map((row) => {
                    const tone =
                      row.status === "paid"
                        ? "success"
                        : row.status === "partial"
                          ? "warning"
                          : "danger";
                    return (
                      <tr
                        key={row.month}
                        className="bg-md-surface-lowest transition-colors hover:bg-md-surface-low"
                      >
                        <td className="truncate px-3 py-2 font-medium text-foreground">
                          {translateMonth(row.month)}
                        </td>
                        <td className="font-mono-num px-3 py-2 text-center text-muted">
                          {row.groups_count}
                        </td>
                        <td className="font-mono-num px-3 py-2 text-end text-foreground">
                          {formatCurrency(row.total_due, "DZD")}
                        </td>
                        <td className="font-mono-num px-3 py-2 text-end text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(row.total_paid, "DZD")}
                        </td>
                        <td
                          className={`font-mono-num px-3 py-2 text-end font-medium ${
                            Number(row.remaining) > 0 ? "text-danger" : "text-muted"
                          }`}
                        >
                          {formatCurrency(row.remaining, "DZD")}
                        </td>
                        <td className="px-3 py-2 text-end">
                          <StatusBadge tone={tone} className="px-2 py-0 text-[10px]">
                            {translateStatus(row.status)}
                          </StatusBadge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : null}

          {activeTab === "checkouts" ? (
            checkouts.length === 0 ? (
              <div className="flex h-full min-h-[120px] items-center justify-center px-4 py-6 text-center text-xs text-muted">
                {t("deskNoCheckoutsHistory", {
                  defaultValue: "No checkout history records yet.",
                })}
              </div>
            ) : (
              <table
                data-label="desk-checkouts-history-table"
                className="w-full min-w-[580px] table-fixed border-collapse text-start text-xs"
              >
                <colgroup>
                  <col className="w-[13%]" />
                  <col className="w-[24%]" />
                  <col className="w-[22%]" />
                  <col className="w-[14%]" />
                  <col className="w-[13%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead className="sticky top-0 z-10 border-b border-md-outline-variant bg-md-surface-container text-[11px] font-medium text-muted">
                  <tr>
                    <th className="px-3 py-2 text-start">
                      {t("deskColMonth", { defaultValue: "Month" })}
                    </th>
                    <th className="px-3 py-2 text-start">
                      {t("deskColGroup", { defaultValue: "Group" })}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {t("deskColPaidDue", { defaultValue: "Paid / Due" })}
                    </th>
                    <th className="px-3 py-2 text-start">
                      {t("deskColMethod", { defaultValue: "Method" })}
                    </th>
                    <th className="px-3 py-2 text-center">
                      {t("deskColStatus", { defaultValue: "Status" })}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {t("deskColDate", { defaultValue: "Date" })}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-md-outline-variant">
                  {checkouts.map((c) => {
                    const due = Math.max(0, Number(c.price ?? 0) - Number(c.discount ?? 0));
                    const statusKey = c.status === "paying" ? "partial" : c.status;
                    const tone =
                      c.status === "paid"
                        ? "success"
                        : c.status === "paying"
                          ? "warning"
                          : "danger";
                    const pm = c.payment_method || "cash";
                    return (
                      <tr
                        key={c.id}
                        className="bg-md-surface-lowest transition-colors hover:bg-md-surface-low"
                      >
                        <td className="truncate px-3 py-2 text-muted">
                          {translateMonth(c.month)}
                        </td>
                        <td className="truncate px-3 py-2 font-medium text-foreground" title={c.group_name}>
                          {c.group_name}
                        </td>
                        <td className="font-mono-num truncate px-3 py-2 text-end text-foreground">
                          {formatCurrency(c.paid_price ?? 0, "DZD")} / {formatCurrency(due, "DZD")}
                        </td>
                        <td className="truncate px-3 py-2 text-muted">
                          {t(`paymentMethod_${pm}`, {
                            defaultValue: pm.replace(/_/g, " "),
                          })}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <StatusBadge tone={tone} className="px-2 py-0 text-[10px]">
                            {translateStatus(statusKey)}
                          </StatusBadge>
                        </td>
                        <td className="font-mono-num truncate px-3 py-2 text-end text-muted">
                          {formatShortDate(c.pay_date || c.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : null}

          {activeTab === "attendance" ? (
            recentPresences.length === 0 ? (
              <div className="flex h-full min-h-[120px] items-center justify-center px-4 py-6 text-center text-xs text-muted">
                {t("deskNoAttendanceLog", {
                  defaultValue: "No attendance records logged yet.",
                })}
              </div>
            ) : (
              <table
                data-label="desk-attendance-log-table"
                className="w-full min-w-[520px] table-fixed border-collapse text-start text-xs"
              >
                <colgroup>
                  <col className="w-[24%]" />
                  <col className="w-[34%]" />
                  <col className="w-[26%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead className="sticky top-0 z-10 border-b border-md-outline-variant bg-md-surface-container text-[11px] font-medium text-muted">
                  <tr>
                    <th className="px-3 py-2 text-start">
                      {t("deskColDate", { defaultValue: "Date" })}
                    </th>
                    <th className="px-3 py-2 text-start">
                      {t("deskColGroup", { defaultValue: "Group" })}
                    </th>
                    <th className="px-3 py-2 text-start">
                      {t("deskColMonthSession", { defaultValue: "Month & Session" })}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {t("deskColStatus", { defaultValue: "Status" })}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-md-outline-variant">
                  {recentPresences.map((p) => {
                    const tone =
                      p.status === "present"
                        ? "success"
                        : p.status === "late"
                          ? "warning"
                          : "danger";
                    return (
                      <tr
                        key={p.id}
                        className="bg-md-surface-lowest transition-colors hover:bg-md-surface-low"
                      >
                        <td className="font-mono-num truncate px-3 py-2 text-muted">
                          {formatDateTime(p.starts_at)}
                        </td>
                        <td className="truncate px-3 py-2 font-medium text-foreground" title={p.group_name}>
                          {p.group_name}
                        </td>
                        <td className="truncate px-3 py-2 text-muted">
                          {translateMonth(p.month)}{" "}
                          {p.session_number
                            ? `— ${t("deskSessionNum", {
                                defaultValue: "Session #{{number}}",
                                number: p.session_number,
                              })}`
                            : ""}
                        </td>
                        <td className="px-3 py-2 text-end">
                          <StatusBadge tone={tone} className="px-2 py-0 text-[10px]">
                            {translateStatus(p.status)}
                          </StatusBadge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : null}
        </div>
      </section>

      <GroupPayModal
        open={Boolean(payingGroup)}
        onClose={() => setPayingGroup(null)}
        student={student}
        group={payingGroup}
        wallet={wallet}
        checkouts={checkouts}
        onSuccess={triggerRefresh}
      />

      <Dialog
        open={Boolean(stopDialogGroup)}
        onClose={() => !stoppingGroupId && setStopDialogGroup(null)}
        size="md"
        dataLabel="desk-stop-settlement-dialog"
        title={t("deskStopGroupConfirmTitle", { defaultValue: "Stop Group Subscription" })}
      >
        <form onSubmit={handleConfirmStop} className="space-y-4 text-xs">
          <FormErrorBanner message={stopError} />

          <div className="rounded-2xl border border-md-outline-variant bg-md-surface-low p-3">
            <div className="font-semibold text-foreground">{stopDialogGroup?.name}</div>
            <div className="text-muted">
              {t("currentDebt", { defaultValue: "Current group debt" })}:{" "}
              <span className="font-mono-num font-semibold text-danger">
                {formatCurrency(stopDialogGroup?.debt ?? 0, "DZD")}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-muted">
              {t("stopSettlementMode", { defaultValue: "Settlement Option" })}
            </label>
            <select
              data-label="desk-stop-mode-select"
              value={stopMode}
              onChange={(e) => {
                setStopMode(e.target.value);
                setStopError("");
              }}
              className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground"
            >
              <option value="keep_debt">
                {t("stopModeKeepDebt", { defaultValue: "Keep debt recorded" })}
              </option>
              <option value="pay_full">
                {t("stopModePayFull", { defaultValue: "Pay full remaining debt now" })}
              </option>
              <option value="pay_partial">
                {t("stopModePayPartial", { defaultValue: "Pay partial amount now" })}
              </option>
              <option value="waive_all">
                {t("stopModeWaiveAll", { defaultValue: "Waive / Exclude all remaining debt" })}
              </option>
            </select>
          </div>

          {(stopMode === "pay_full" || stopMode === "pay_partial") && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-muted">
                  {t("paymentMethod", { defaultValue: "Payment Method" })}
                </label>
                <select
                  data-label="desk-stop-method-select"
                  value={stopMethod}
                  onChange={(e) => setStopMethod(e.target.value)}
                  className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground"
                >
                  {["cash", "wallet", "baridimob", "ccp", "bank_transfer", "card"].map((pm) => (
                    <option key={pm} value={pm}>
                      {pm.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              {stopMode === "pay_partial" && (
                <div>
                  <label className="mb-1 block font-medium text-muted">
                    {t("partialAmount", { defaultValue: "Partial Amount (DZD)" })}
                  </label>
                  <SessionPriceStepper
                    dataLabel="desk-stop-partial-amount"
                    ariaLabel={t("partialAmount", { defaultValue: "Partial Amount (DZD)" })}
                    value={stopPartialAmount}
                    min={0}
                    max={Number(stopDialogGroup?.debt ?? 0)}
                    sessionPrice={
                      Number(stopDialogGroup?.price_per_month ?? 0) /
                      Math.max(1, Number(stopDialogGroup?.nb_session ?? 4))
                    }
                    showHint
                    onChange={(nextVal) => {
                      setStopPartialAmount(nextVal);
                      setStopError("");
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {stopMode === "waive_all" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-muted">
                  {t("discountBearer", { defaultValue: "Waiver Absorbed By" })}
                </label>
                <select
                  data-label="desk-stop-bearer-select"
                  value={stopBearer}
                  onChange={(e) => setStopBearer(e.target.value)}
                  className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground"
                >
                  <option value="both">{t("bearerBoth", { defaultValue: "Both" })}</option>
                  <option value="school">{t("bearerSchool", { defaultValue: "School Only" })}</option>
                  <option value="teacher">{t("bearerTeacher", { defaultValue: "Teacher Only" })}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-muted">
                  {t("discountReason", { defaultValue: "Reason" })}
                </label>
                <input
                  data-label="desk-stop-reason-input"
                  type="text"
                  value={stopReason}
                  onChange={(e) => setStopReason(e.target.value)}
                  className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-md-outline-variant pt-3">
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              dataLabel="desk-stop-cancel-btn"
              onClick={() => setStopDialogGroup(null)}
            >
              {t("cancel", { defaultValue: "Cancel" })}
            </ActionButton>
            <ActionButton
              type="submit"
              variant="danger"
              size="sm"
              loading={Boolean(stoppingGroupId)}
              dataLabel="desk-stop-confirm-btn"
            >
              {t("deskConfirmStopGroup", { defaultValue: "Stop Subscription" })}
            </ActionButton>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export default DeskStudentTablesPanel;
