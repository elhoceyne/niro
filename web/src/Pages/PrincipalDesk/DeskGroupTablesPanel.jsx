import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  DoorOpen,
  GraduationCap,
  Play,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import {
  EmptyState,
  SearchInput,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableEmptyRow,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import {
  cancelSession,
  createException,
  createPresenceSheet,
  markPresence,
  removePresence,
} from "@/services/sessions.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";

const ATTENDANCE_TONES = {
  present: "success",
  absent: "danger",
  unmarked: "neutral",
};

function getCurrentMonthNumber(dateStr) {
  const parsed = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(parsed.getTime())) return new Date().getMonth() + 1;
  return parsed.getMonth() + 1;
}

export function DeskGroupTablesPanel({ session, selectedDate, onRefresh }) {
  const { t } = useTranslation();

  const [rosterSearch, setRosterSearch] = useState("");
  const [rosterFilter, setRosterFilter] = useState("all");
  const [localPresenceId, setLocalPresenceId] = useState(session?.presence_id ?? null);
  const [localStatusMap, setLocalStatusMap] = useState({});
  const [busyStudentId, setBusyStudentId] = useState(null);
  const [sheetBusy, setSheetBusy] = useState(false);

  const sheetPromiseRef = useRef(null);
  const occurrenceKeyRef = useRef(session?.occurrence_id || session?.session_id || null);

  useEffect(() => {
    const nextKey = session?.occurrence_id || session?.session_id || null;
    if (occurrenceKeyRef.current !== nextKey) {
      occurrenceKeyRef.current = nextKey;
      sheetPromiseRef.current = null;
      setRosterSearch("");
      setRosterFilter("all");
    }
    setLocalPresenceId(session?.presence_id ?? null);
    const nextMap = {};
    for (const row of session?.roster ?? []) {
      if (row?.student_id) {
        nextMap[row.student_id] = row.attendance_status || "unmarked";
      }
    }
    setLocalStatusMap(nextMap);
  }, [session]);

  const effectivePresenceId = localPresenceId || session?.presence_id || null;

  const rosterWithLocalStatus = useMemo(() => {
    const rows = Array.isArray(session?.roster) ? session.roster : [];
    return rows.map((row) => ({
      ...row,
      attendance_status:
        localStatusMap[row.student_id] ?? row.attendance_status ?? "unmarked",
    }));
  }, [localStatusMap, session?.roster]);

  const summaryCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    let inDebt = 0;
    let totalDebt = 0;
    for (const st of rosterWithLocalStatus) {
      if (st.attendance_status === "present") present += 1;
      else if (st.attendance_status === "absent") absent += 1;
      else unmarked += 1;
      const debt = Number(st.debt ?? 0);
      if (debt > 0) {
        inDebt += 1;
        totalDebt += debt;
      }
    }
    return {
      present,
      absent,
      unmarked,
      inDebt,
      totalDebt,
      total: rosterWithLocalStatus.length,
    };
  }, [rosterWithLocalStatus]);

  const filteredRoster = useMemo(() => {
    const term = rosterSearch.trim().toLowerCase();
    return rosterWithLocalStatus.filter((row) => {
      if (rosterFilter === "present" && row.attendance_status !== "present") return false;
      if (rosterFilter === "unmarked" && row.attendance_status === "present") return false;
      if (rosterFilter === "debt" && Number(row.debt ?? 0) <= 0) return false;
      if (!term) return true;
      const name = String(row.name || "").toLowerCase();
      const phone = String(row.phone || "").toLowerCase();
      return name.includes(term) || phone.includes(term);
    });
  }, [rosterFilter, rosterSearch, rosterWithLocalStatus]);

  const ensurePresenceSheet = useCallback(async () => {
    if (effectivePresenceId) return effectivePresenceId;
    if (sheetPromiseRef.current) return sheetPromiseRef.current;
    if (!session?.group_id || !session?.session_id) {
      throw new Error("Missing session details.");
    }

    const promise = createPresenceSheet({
      group_id: session.group_id,
      session_id: session.session_id,
      starts_at: session.starts_at,
      ends_at: session.ends_at,
      month: getCurrentMonthNumber(selectedDate || session.starts_at),
      type: session.type || "normal",
    })
      .then((res) => {
        const createdId = res?.id ?? res?.data?.id ?? null;
        if (!createdId) {
          throw new Error("Presence sheet ID missing from response.");
        }
        setLocalPresenceId(createdId);
        return createdId;
      })
      .finally(() => {
        sheetPromiseRef.current = null;
      });

    sheetPromiseRef.current = promise;
    return promise;
  }, [effectivePresenceId, selectedDate, session]);

  const handleOpenSheet = async () => {
    if (!session || effectivePresenceId || sheetBusy) return;
    setSheetBusy(true);
    try {
      await ensurePresenceSheet();
      notifySuccess(t("deskSheetOpenedSuccess", { defaultValue: "Attendance sheet opened." }));
      await onRefresh?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSheetBusy(false);
    }
  };

  const handleCancelSheet = async () => {
    if (!effectivePresenceId || sheetBusy) return;
    const confirmed = await confirmAction({
      title: t("deskCancelSheetTitle", { defaultValue: "Cancel attendance sheet?" }),
      text: t("deskCancelSheetText", {
        defaultValue: "This will remove the active presence sheet for this session.",
      }),
      confirmText: t("deskCancelSheetAction", { defaultValue: "Cancel sheet" }),
      cancelText: t("cancel"),
      confirmButtonColor: "#dc2626",
    });
    if (!confirmed) return;

    setSheetBusy(true);
    try {
      await cancelSession(effectivePresenceId);
      setLocalPresenceId(null);
      setLocalStatusMap({});
      notifySuccess(t("deskSheetCanceledSuccess", { defaultValue: "Attendance sheet canceled." }));
      await onRefresh?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSheetBusy(false);
    }
  };

  const handleCreateException = async () => {
    if (!session?.session_id || sheetBusy) return;
    const targetDate = selectedDate || String(session.starts_at || "").slice(0, 10);
    const confirmed = await confirmAction({
      title: t("deskRescheduleExceptionTitle", { defaultValue: "Mark session exception?" }),
      text: t("deskRescheduleExceptionText", {
        defaultValue: "Cancel or reschedule this session occurrence on {{date}}.",
        date: targetDate || "—",
      }),
      confirmText: t("deskConfirmExceptionBtn", { defaultValue: "Add exception" }),
      cancelText: t("cancel"),
      confirmButtonColor: "#d97706",
    });
    if (!confirmed) return;

    setSheetBusy(true);
    try {
      await createException(session.session_id, { date: targetDate });
      notifySuccess(t("deskExceptionAddedSuccess", { defaultValue: "Session exception recorded." }));
      await onRefresh?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSheetBusy(false);
    }
  };

  const handleToggleAttendance = async (student) => {
    if (!student?.student_id || busyStudentId || sheetBusy) return;
    const isCurrentlyPresent = student.attendance_status === "present";

    setBusyStudentId(student.student_id);
    try {
      const presenceId = isCurrentlyPresent
        ? effectivePresenceId
        : await ensurePresenceSheet();

      if (!presenceId) return;

      if (isCurrentlyPresent) {
        await removePresence(presenceId, student.student_id);
        setLocalStatusMap((prev) => ({ ...prev, [student.student_id]: "absent" }));
        notifySuccess(
          t("deskMarkedAbsentSuccess", {
            defaultValue: "{{name}} marked absent.",
            name: student.name,
          })
        );
      } else {
        await markPresence(presenceId, student.student_id);
        setLocalStatusMap((prev) => ({ ...prev, [student.student_id]: "present" }));
        notifySuccess(
          t("deskMarkedPresentSuccess", {
            defaultValue: "{{name}} marked present.",
            name: student.name,
          })
        );
      }
      await onRefresh?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setBusyStudentId(null);
    }
  };

  if (!session) {
    return (
      <div
        data-label="desk-group-empty-panel"
        className="flex h-full min-h-0 flex-col items-center justify-center rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6"
      >
        <EmptyState
          title={t("deskNoGroupSelectedTitle", { defaultValue: "No group session selected" })}
          description={t("deskNoGroupSelectedDesc", {
            defaultValue:
              "Select a scheduled group session from the calendar or day list to take attendance and review student balances.",
          })}
          className="w-full max-w-md border-none bg-transparent py-6"
        />
      </div>
    );
  }

  const enrolledCount = Number(session.enrolled_count ?? summaryCounts.total ?? 0);
  const presentCount = summaryCounts.present;
  const sheetStatusKey = effectivePresenceId
    ? session.presence_status === "not_started"
      ? "started"
      : session.presence_status || "started"
    : "not_started";

  return (
    <SafeBoundary
      title={t("deskGroupPanelError", { defaultValue: "Unable to render group attendance panel" })}
      onReset={onRefresh}
    >
      <div
        data-label="desk-group-tables-panel"
        className="flex h-full min-h-0 flex-col gap-3 lg:overflow-hidden"
      >
        {/* Header Strip */}
        <div className="shrink-0 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display truncate text-base font-semibold text-foreground">
                  {session.group_name || session.module || t("group", { defaultValue: "Group" })}
                </h2>
                {session.module ? (
                  <StatusBadge tone="primary">{session.module}</StatusBadge>
                ) : null}
                {session.level_label ? (
                  <StatusBadge tone="neutral">{session.level_label}</StatusBadge>
                ) : null}
                <StatusBadge
                  tone={effectivePresenceId ? "success" : "warning"}
                  className="font-mono-num"
                >
                  <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    {presentCount} / {enrolledCount}
                  </span>
                </StatusBadge>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1 truncate">
                  <GraduationCap className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">{session.teacher_name || "—"}</span>
                </span>
                <span className="inline-flex items-center gap-1 truncate">
                  <DoorOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {session.classroom || t("deskNoClassroom", { defaultValue: "Room TBD" })}
                  </span>
                </span>
                <span className="font-mono-num inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{session.time_label || "—"}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {!effectivePresenceId ? (
                <ActionButton
                  type="button"
                  variant="primary"
                  size="sm"
                  dataLabel="desk-open-presence-sheet"
                  loading={sheetBusy}
                  onClick={handleOpenSheet}
                >
                  <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("deskStartOpenSheet", { defaultValue: "Start / Open Sheet" })}</span>
                </ActionButton>
              ) : (
                <StatusBadge tone="success">
                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{t("deskSheetOpenBadge", { defaultValue: "Sheet Open" })}</span>
                </StatusBadge>
              )}

              <ActionButton
                type="button"
                variant="outline"
                size="sm"
                dataLabel="desk-reschedule-exception"
                disabled={sheetBusy}
                onClick={handleCreateException}
              >
                <CalendarOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {t("deskRescheduleException", { defaultValue: "Reschedule Exception" })}
                </span>
              </ActionButton>

              {effectivePresenceId ? (
                <ActionButton
                  type="button"
                  variant="danger-subtle"
                  size="sm"
                  dataLabel="desk-cancel-presence-sheet"
                  disabled={sheetBusy}
                  onClick={handleCancelSheet}
                >
                  <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("deskCancelSheet", { defaultValue: "Cancel Sheet" })}</span>
                </ActionButton>
              ) : null}
            </div>
          </div>
        </div>

        {/* Top Table: Selected Session Attendance Roster */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/60 px-4 py-2.5">
            <div className="min-w-0">
              <h3 className="truncate text-xs font-semibold text-foreground">
                {t("deskAttendanceRosterTitle", {
                  defaultValue: "Session Attendance Roster",
                })}
              </h3>
              <p className="truncate text-[11px] text-muted">
                {t("deskAttendanceRosterHint", {
                  defaultValue:
                    "1-click attendance opens the sheet automatically if not started yet.",
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-0.5">
                {[
                  { id: "all", label: t("deskFilterAll", { defaultValue: "All" }) },
                  { id: "present", label: t("deskStatusPresent", { defaultValue: "Present" }) },
                  { id: "unmarked", label: t("deskFilterPending", { defaultValue: "Pending" }) },
                  { id: "debt", label: t("deskFilterDebt", { defaultValue: "In Debt" }) },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    data-label={`desk-roster-filter-${chip.id}`}
                    onClick={() => setRosterFilter(chip.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      rosterFilter === chip.id
                        ? "bg-md-secondary-container text-md-on-secondary-container"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <SearchInput
                id="desk-group-roster-search"
                value={rosterSearch}
                onChange={setRosterSearch}
                placeholder={t("deskSearchStudentPlaceholder", {
                  defaultValue: "Search student...",
                })}
                dataLabel="desk-group-roster-search"
                className="h-8 w-full sm:w-44 text-xs"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
            <Table className="w-full min-w-[540px] table-fixed" data-label="desk-group-roster-table">
              <TableHead className="sticky top-0 z-10">
                <TableRow tone="group">
                  <TableHeaderCell className="w-[38%] px-3 py-2">
                    {t("roleStudent")}
                  </TableHeaderCell>
                  <TableHeaderCell className="w-[30%] px-3 py-2">
                    {t("deskFinancialWalletCol", { defaultValue: "Financial / Wallet" })}
                  </TableHeaderCell>
                  <TableHeaderCell align="end" className="w-[32%] px-3 py-2">
                    {t("deskAttendanceCol", { defaultValue: "Attendance" })}
                  </TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredRoster.length === 0 ? (
                  <TableEmptyRow colSpan={3}>
                    {t("deskNoRosterStudents", {
                      defaultValue: "No students match this session filter.",
                    })}
                  </TableEmptyRow>
                ) : (
                  filteredRoster.map((student) => {
                    const isPresent = student.attendance_status === "present";
                    const isBusy = busyStudentId === student.student_id;
                    const debt = Number(student.debt ?? 0);
                    const walletBalance = Number(student.wallet_balance ?? 0);
                    const statusLabel =
                      student.attendance_status === "present"
                        ? t("deskStatusPresent", { defaultValue: "Present" })
                        : student.attendance_status === "absent"
                          ? t("deskStatusAbsent", { defaultValue: "Absent" })
                          : t("deskStatusUnmarked", { defaultValue: "Unmarked" });

                    return (
                      <TableRow
                        key={student.student_id}
                        tone={isPresent ? "success" : debt > 0 ? "warning" : "default"}
                      >
                        <TableCell nowrap={false} className="px-3 py-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-foreground">
                              {student.name || t("roleStudent")}
                            </div>
                            <div className="font-mono-num truncate text-[11px] text-muted">
                              {student.phone || "—"}
                              {student.nb_session > 0
                                ? ` · ${t("deskSessionsLeftShort", {
                                    defaultValue: "{{count}} left",
                                    count: student.nb_session,
                                  })}`
                                : ""}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell nowrap={false} className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1">
                            {debt > 0 ? (
                              <StatusBadge tone="danger" className="font-mono-num">
                                {t("deskDebtLabel", { defaultValue: "Debt" })}{" "}
                                {formatCurrency(debt, "DZD")}
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="success">
                                {translateStatus("paid")}
                              </StatusBadge>
                            )}
                            <StatusBadge tone="neutral" className="font-mono-num">
                              <Wallet className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{formatCurrency(walletBalance, "DZD")}</span>
                            </StatusBadge>
                          </div>
                        </TableCell>

                        <TableCell align="end" className="px-3 py-2">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <StatusBadge
                              tone={
                                ATTENDANCE_TONES[student.attendance_status] || "neutral"
                              }
                            >
                              {statusLabel}
                            </StatusBadge>
                            <ActionButton
                              type="button"
                              size="xs"
                              variant={isPresent ? "outline" : "primary"}
                              dataLabel={`desk-toggle-attendance-${student.student_id}`}
                              loading={isBusy}
                              disabled={Boolean(busyStudentId) || sheetBusy}
                              onClick={() => handleToggleAttendance(student)}
                            >
                              {isPresent ? (
                                <>
                                  <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>
                                    {t("deskMarkAbsent", { defaultValue: "Mark Absent" })}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>
                                    {t("deskMarkPresent", { defaultValue: "Mark Present" })}
                                  </span>
                                </>
                              )}
                            </ActionButton>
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

        {/* Bottom Group Sessions Summary Strip */}
        <div
          data-label="desk-group-summary-strip"
          className="shrink-0 overflow-x-auto rounded-[20px] border border-md-outline-variant bg-md-surface-low"
        >
          <Table className="w-full min-w-[540px] table-fixed">
            <TableHead>
              <TableRow tone="group">
                <TableHeaderCell className="w-[24%] px-3 py-1.5 text-[11px]">
                  {t("deskSheetStateCol", { defaultValue: "Sheet State" })}
                </TableHeaderCell>
                <TableHeaderCell className="w-[26%] px-3 py-1.5 text-[11px]">
                  {t("deskAttendanceSummaryCol", { defaultValue: "Present / Absent / Pending" })}
                </TableHeaderCell>
                <TableHeaderCell className="w-[25%] px-3 py-1.5 text-[11px]">
                  {t("deskScheduleTypeCol", { defaultValue: "Schedule & Capacity" })}
                </TableHeaderCell>
                <TableHeaderCell align="end" className="w-[25%] px-3 py-1.5 text-[11px]">
                  {t("deskGroupDebtCol", { defaultValue: "Roster Debt" })}
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell className="px-3 py-2">
                  <StatusBadge tone={effectivePresenceId ? "success" : "warning"}>
                    {effectivePresenceId
                      ? translateStatus(sheetStatusKey)
                      : t("deskNotStarted", { defaultValue: "Not Started" })}
                  </StatusBadge>
                </TableCell>
                <TableCell className="font-mono-num px-3 py-2 text-xs">
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {summaryCounts.present}
                  </span>
                  {" / "}
                  <span className="font-medium text-red-700 dark:text-red-400">
                    {summaryCounts.absent}
                  </span>
                  {" / "}
                  <span className="text-muted">{summaryCounts.unmarked}</span>
                </TableCell>
                <TableCell className="px-3 py-2 text-xs text-muted">
                  <span className="truncate">
                    {session.repeating || "weekly"} · {enrolledCount}/{session.capacity || "—"}
                  </span>
                </TableCell>
                <TableCell align="end" className="font-mono-num px-3 py-2 text-xs">
                  <StatusBadge tone={summaryCounts.totalDebt > 0 ? "danger" : "success"}>
                    {summaryCounts.inDebt} · {formatCurrency(summaryCounts.totalDebt, "DZD")}
                  </StatusBadge>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>
    </SafeBoundary>
  );
}

export default DeskGroupTablesPanel;
