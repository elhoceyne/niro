import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Banknote,
  Calendar,
  CheckCircle2,
  DoorOpen,
  FileSpreadsheet,
  GraduationCap,
  RefreshCw,
  Ticket,
  Users,
  X,
} from "lucide-react";
import {
  ActionButton,
  FormErrorBanner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  IconButton,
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
import { fetchAllDawarats } from "@/services/dawarat.js";
import { exportPayoutsCsv, previewPayouts, settlePayout } from "@/services/payouts.js";
import { cancelTicket, fetchTickets, payTicket } from "@/services/tickets.js";
import { downloadCsvRows } from "@/utils/exportCsv.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";

const PAYMENT_METHODS = ["cash", "bank_transfer", "ccp", "card"];

function normalizeArray(res, nestedKey) {
  if (Array.isArray(res)) return res;
  if (nestedKey && Array.isArray(res?.[nestedKey])) return res[nestedKey];
  if (Array.isArray(res?.data?.data)) return res.data.data;
  if (Array.isArray(res?.data)) return res.data;
  return [];
}

function getWorkshopRemaining(dawarat) {
  const cap = Number(dawarat?.capacity ?? 0);
  if (dawarat?.remaining_places != null) {
    return {
      remaining: Math.max(0, Number(dawarat.remaining_places)),
      capacity: cap,
    };
  }
  const activeCount =
    dawarat?.tickets_count != null
      ? Number(dawarat.tickets_count)
      : (dawarat?.tickets?.filter((tk) => tk.status !== "canceled").length ?? 0);
  return {
    remaining: Math.max(0, cap - activeCount),
    capacity: cap,
  };
}

function formatTeacherName(userObj) {
  return [userObj?.firstname, userObj?.lastname].filter(Boolean).join(" ").trim() || "—";
}

function formatPaymentMethodLabel(method, t) {
  const key = String(method || "cash").toLowerCase();
  if (key === "bank_transfer") return t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" });
  if (key === "ccp") return t("paymentMethodCcp", { defaultValue: "CCP / Postal" });
  if (key === "card") return t("paymentMethodCard", { defaultValue: "Card" });
  return t("paymentMethodCash", { defaultValue: "Cash" });
}

export function DeskDawaratPortal({ selectedDate, activeDepartmentId }) {
  const { t, i18n } = useTranslation();
  const dateLocale =
    i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";

  const [workshops, setWorkshops] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [payoutRows, setPayoutRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [workshopSearch, setWorkshopSearch] = useState("");
  const [selectedWorkshopId, setSelectedWorkshopId] = useState(null);
  const [ticketFilter, setTicketFilter] = useState("all");
  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketBusyId, setTicketBusyId] = useState(null);

  const [settleTarget, setSettleTarget] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [settleError, setSettleError] = useState("");
  const [isSettling, setIsSettling] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const requestIdRef = useRef(0);
  const settlingRef = useRef(false);

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    const deptParam =
      activeDepartmentId && activeDepartmentId !== "all"
        ? { department_id: activeDepartmentId }
        : {};

    try {
      const [dawaratRes, ticketsRes, payoutsRes] = await Promise.all([
        fetchAllDawarats({ perPage: 200, ...deptParam }),
        fetchTickets({
          perPage: 250,
          sortBy: "created_at",
          sortDirection: "desc",
          ...deptParam,
        }),
        previewPayouts({ category: "dawarat_teacher", ...deptParam }),
      ]);
      if (reqId !== requestIdRef.current) return;

      const workshopList = normalizeArray(dawaratRes, "data");
      const ticketList = normalizeArray(ticketsRes, "data");
      const payoutList = normalizeArray(payoutsRes, "data");

      setWorkshops(workshopList);
      setTickets(ticketList);
      setPayoutRows(payoutList);

      setSelectedWorkshopId((prev) => {
        if (prev && workshopList.some((w) => w.id === prev)) return prev;
        return workshopList[0]?.id ?? null;
      });
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(extractApiErrors(err).message);
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [activeDepartmentId]);

  useEffect(() => {
    loadData();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadData]);

  const filteredWorkshops = useMemo(() => {
    const term = workshopSearch.trim().toLowerCase();
    if (!term) return workshops;
    return workshops.filter((w) => {
      const title = `${w.module || ""} ${w.name || ""}`.toLowerCase();
      const teacher = formatTeacherName(w.teacher?.user).toLowerCase();
      return title.includes(term) || teacher.includes(term);
    });
  }, [workshopSearch, workshops]);

  const selectedWorkshop = useMemo(
    () =>
      selectedWorkshopId
        ? workshops.find((w) => w.id === selectedWorkshopId) ?? null
        : null,
    [selectedWorkshopId, workshops]
  );

  const workshopIds = useMemo(
    () => new Set(workshops.map((w) => w.id)),
    [workshops]
  );

  const filteredTickets = useMemo(() => {
    const term = ticketSearch.trim().toLowerCase();
    return tickets.filter((tk) => {
      if (
        activeDepartmentId &&
        activeDepartmentId !== "all" &&
        tk.dawarat_id &&
        !workshopIds.has(tk.dawarat_id)
      ) {
        return false;
      }
      if (selectedWorkshopId && tk.dawarat_id && tk.dawarat_id !== selectedWorkshopId) {
        return false;
      }
      if (ticketFilter === "waiting" && tk.status !== "waiting") return false;
      if (ticketFilter === "paid" && tk.status !== "paid") return false;
      if (!term) return true;
      const studentName = formatTeacherName(tk.student?.user).toLowerCase();
      const title = `${tk.title || ""} ${tk.dawarat?.module || ""}`.toLowerCase();
      return studentName.includes(term) || title.includes(term);
    });
  }, [activeDepartmentId, selectedWorkshopId, ticketFilter, ticketSearch, tickets, workshopIds]);

  const summaryStats = useMemo(() => {
    const waitingTickets = tickets.filter((tk) => tk.status === "waiting").length;
    const unpaidPayoutsTotal = payoutRows.reduce(
      (sum, row) => sum + Number(row?.unpaid_balance ?? 0),
      0
    );
    return {
      workshopsCount: workshops.length,
      waitingTickets,
      unpaidPayoutsTotal,
    };
  }, [payoutRows, tickets, workshops.length]);

  const handlePayTicket = async (ticket) => {
    if (!ticket?.id || ticketBusyId) return;
    setTicketBusyId(ticket.id);
    try {
      await payTicket(ticket.id);
      notifySuccess(t("deskTicketPaidSuccess", { defaultValue: "Ticket marked as paid." }));
      await loadData();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setTicketBusyId(null);
    }
  };

  const handleCancelTicket = async (ticket) => {
    if (!ticket?.id || ticketBusyId) return;
    const confirmed = await confirmAction({
      title: t("deskCancelTicketTitle", { defaultValue: "Cancel this ticket?" }),
      text: t("deskCancelTicketText", {
        defaultValue: "This will release the workshop seat and void the pending ticket.",
      }),
      confirmText: t("cancel"),
      cancelText: t("close"),
      confirmButtonColor: "#dc2626",
    });
    if (!confirmed) return;

    setTicketBusyId(ticket.id);
    try {
      await cancelTicket(ticket.id);
      notifySuccess(t("deskTicketCanceledSuccess", { defaultValue: "Ticket canceled." }));
      await loadData();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setTicketBusyId(null);
    }
  };

  const openSettleDialog = (row) => {
    setSettleTarget(row);
    setPaymentMethod("cash");
    setNotes("");
    setSettleError("");
  };

  const handleConfirmSettle = async (e) => {
    e?.preventDefault();
    if (!settleTarget || settlingRef.current) return;
    const items = Array.isArray(settleTarget.unpaid_items) ? settleTarget.unpaid_items : [];
    if (items.length === 0 || Number(settleTarget.unpaid_balance ?? 0) <= 0) {
      setSettleError(
        t("deskNoUnpaidPayoutItems", { defaultValue: "No unpaid items to settle." })
      );
      return;
    }

    settlingRef.current = true;
    setIsSettling(true);
    setSettleError("");
    try {
      const res = await settlePayout({
        category: "dawarat_teacher",
        recipient_key: settleTarget.recipient_key,
        recipient_type: settleTarget.recipient_type || "teacher",
        recipient_teacher_id: settleTarget.recipient_teacher_id || null,
        recipient_name: settleTarget.recipient_name,
        department_id: settleTarget.department_id || null,
        payment_method: paymentMethod,
        notes: notes.trim() || null,
        items,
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
      setSettleTarget(null);
      await loadData();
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
    if (isExporting) return;
    setIsExporting(true);
    const filename = "dawarat-teacher-payouts.csv";
    try {
      await exportPayoutsCsv({ category: "dawarat_teacher" }, filename);
      notifySuccess(t("deskPayoutsExported", { defaultValue: "Payouts CSV exported." }));
    } catch {
      const headers = [
        t("roleTeacher"),
        t("grossCollected"),
        t("earnedTotal"),
        t("alreadyPaid"),
        t("unpaidBalance"),
      ];
      const rows = payoutRows.map((row) => [
        row.recipient_name || "—",
        Number(row.gross_collected ?? 0).toFixed(2),
        Number(row.earned_total ?? 0).toFixed(2),
        Number(row.already_paid ?? 0).toFixed(2),
        Number(row.unpaid_balance ?? 0).toFixed(2),
      ]);
      downloadCsvRows(filename, headers, rows);
      notifySuccess(t("deskPayoutsExported", { defaultValue: "Payouts CSV exported." }));
    } finally {
      setIsExporting(false);
    }
  };

  const selectedSeats = selectedWorkshop ? getWorkshopRemaining(selectedWorkshop) : { remaining: 0, capacity: 0 };
  const occupiedSeats = Math.max(0, selectedSeats.capacity - selectedSeats.remaining);
  const occupancyPct =
    selectedSeats.capacity > 0
      ? Math.min(100, Math.round((occupiedSeats / selectedSeats.capacity) * 100))
      : 0;

  return (
    <SafeBoundary
      title={t("deskDawaratPortalError", { defaultValue: "Unable to load Dawarat portal" })}
      onReset={loadData}
    >
      <Dialog
        open={Boolean(settleTarget)}
        onClose={() => !isSettling && setSettleTarget(null)}
        size="md"
        dataLabel="desk-settle-dawarat-payout-dialog"
        title={t("settlePayout")}
        subtitle={settleTarget?.recipient_name}
        closeLabel={t("close")}
      >
        {settleTarget ? (
          <form onSubmit={handleConfirmSettle} className="space-y-4">
            <FormErrorBanner message={settleError} />

            <div className="rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted">{t("unpaidBalance")}</span>
                <span className="font-mono-num text-base font-bold text-primary">
                  {formatCurrency(settleTarget.unpaid_balance ?? 0, "DZD")}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-muted">
                {t("deskItemsIncludedCount", {
                  defaultValue: "{{count}} workshop session item(s) included.",
                  count: settleTarget.unpaid_items?.length ?? 0,
                })}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-foreground">
                {t("paymentMethod")}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    data-label={`desk-dawarat-method-${method}`}
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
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
              <label htmlFor="desk-dawarat-notes" className="mb-1 block text-xs font-medium text-foreground">
                {t("notes")}
              </label>
              <input
                id="desk-dawarat-notes"
                data-label="desk-dawarat-payout-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("payoutNotesPlaceholder", {
                  defaultValue: "Receipt note or transfer reference...",
                })}
                className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setSettleTarget(null)}
                disabled={isSettling}
              >
                {t("cancel")}
              </ActionButton>
              <ActionButton
                type="submit"
                variant="primary"
                size="md"
                dataLabel="desk-confirm-settle-dawarat-payout"
                loading={isSettling}
                loadingText={t("saving")}
              >
                <Banknote className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("settlePayout")}</span>
              </ActionButton>
            </div>
          </form>
        ) : null}
      </Dialog>

      <div
        data-label="desk-dawarat-portal"
        className="grid min-h-0 grid-cols-1 gap-3 p-3 lg:h-full lg:grid-cols-12 lg:overflow-hidden"
      >
        {/* Left: One-Time Dawarat Workshops Queue */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest lg:col-span-3">
          <div className="shrink-0 space-y-2 border-b border-md-outline-variant bg-md-surface-low/60 px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display truncate text-sm font-semibold text-foreground">
                {t("deskDawaratWorkshopsTitle", { defaultValue: "Dawarat Workshops" })}
              </h2>
              <IconButton
                size="sm"
                tone="neutral"
                onClick={loadData}
                loading={isLoading}
                dataLabel="desk-dawarat-refresh"
                aria-label={t("refresh")}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            </div>
            <SearchInput
              id="desk-dawarat-search"
              value={workshopSearch}
              onChange={setWorkshopSearch}
              placeholder={t("deskSearchWorkshops", { defaultValue: "Filter workshops..." })}
              dataLabel="desk-dawarat-search"
              className="h-8 text-xs"
            />
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden p-2.5">
            {error ? <FormErrorBanner message={error} /> : null}
            {isLoading && workshops.length === 0 ? (
              <TableSkeleton rows={4} columns={2} bare />
            ) : filteredWorkshops.length === 0 ? (
              <EmptyState
                title={t("deskNoWorkshopsTitle", { defaultValue: "No workshops found" })}
                description={t("deskNoWorkshopsDesc", {
                  defaultValue: "No Dawarat workshops match your current filter.",
                })}
                className="py-8"
              />
            ) : (
              filteredWorkshops.map((w) => {
                const { remaining, capacity } = getWorkshopRemaining(w);
                const selected = selectedWorkshop?.id === w.id;
                const seatTone =
                  remaining > 5 ? "success" : remaining > 0 ? "warning" : "danger";
                return (
                  <button
                    key={w.id}
                    type="button"
                    data-label={`desk-dawarat-item-${w.id}`}
                    onClick={() =>
                      setSelectedWorkshopId((prev) => (prev === w.id ? null : w.id))
                    }
                    className={`w-full rounded-[18px] border p-3 text-start transition-colors ${
                      selected
                        ? "border-primary/40 bg-md-primary-container/45"
                        : "border-md-outline-variant bg-md-surface-low/50 hover:bg-md-surface-low"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-foreground">
                          {[w.module, w.name].filter(Boolean).join(" · ") || t("dawarat")}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-muted">
                          {formatTeacherName(w.teacher?.user)}
                        </div>
                      </div>
                      <StatusBadge tone={seatTone} className="font-mono-num shrink-0">
                        {remaining} / {capacity}
                      </StatusBadge>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="font-mono-num">
                        {t("sessionsUnit", { count: Number(w.nb_session ?? 0) })}
                      </span>
                      <span className="font-mono-num font-medium text-foreground">
                        {formatCurrency(w.price_per_month ?? 0, "DZD")}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Center: Ticket Reservations & Multi-Teacher Payouts */}
        <section className="flex min-h-0 flex-col gap-3 overflow-hidden lg:col-span-6">
          {/* Top: Ticket Reservations & Check-In */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/60 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <Ticket className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <h3 className="truncate text-xs font-semibold text-foreground">
                  {t("deskTicketReservationsTitle", {
                    defaultValue: "Ticket Reservations & Check-In",
                  })}
                </h3>
                {selectedWorkshopId ? (
                  <button
                    type="button"
                    data-label="desk-clear-dawarat-filter"
                    onClick={() => setSelectedWorkshopId(null)}
                    className="rounded-full bg-md-secondary-container px-2 py-0.5 text-[10px] font-medium text-md-on-secondary-container hover:opacity-80"
                  >
                    {t("deskShowAllWorkshops", { defaultValue: "Show all" })}
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-0.5 rounded-full border border-md-outline-variant bg-md-surface-container p-0.5">
                  {["all", "waiting", "paid"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      data-label={`desk-ticket-filter-${st}`}
                      onClick={() => setTicketFilter(st)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        ticketFilter === st
                          ? "bg-md-secondary-container text-md-on-secondary-container"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {st === "all"
                        ? t("deskFilterAll", { defaultValue: "All" })
                        : translateStatus(st)}
                    </button>
                  ))}
                </div>
                <SearchInput
                  id="desk-dawarat-ticket-search"
                  value={ticketSearch}
                  onChange={setTicketSearch}
                  placeholder={t("deskSearchTickets", { defaultValue: "Search student..." })}
                  dataLabel="desk-dawarat-ticket-search"
                  className="h-7 w-full sm:w-36 text-xs"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
              <Table className="w-full min-w-[540px] table-fixed" data-label="desk-dawarat-tickets-table">
                <TableHead className="sticky top-0 z-10">
                  <TableRow tone="group">
                    <TableHeaderCell className="w-[32%] px-3 py-2">
                      {t("roleStudent")}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[28%] px-3 py-2">
                      {t("dawarat")}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[22%] px-3 py-2">
                      {t("status")} / {t("price")}
                    </TableHeaderCell>
                    <TableHeaderCell align="end" className="w-[18%] px-3 py-2">
                      {t("commonActions")}
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredTickets.length === 0 ? (
                    <TableEmptyRow colSpan={4}>
                      {t("deskNoTicketsFound", {
                        defaultValue: "No ticket reservations match this filter.",
                      })}
                    </TableEmptyRow>
                  ) : (
                    filteredTickets.map((tk) => {
                      const isBusy = ticketBusyId === tk.id;
                      const netPrice = Math.max(
                        0,
                        Number(tk.price ?? 0) - Number(tk.discount ?? 0)
                      );
                      return (
                        <TableRow
                          key={tk.id}
                          tone={tk.status === "waiting" ? "warning" : "default"}
                        >
                          <TableCell nowrap={false} className="px-3 py-2">
                            <div className="truncate text-xs font-medium text-foreground">
                              {formatTeacherName(tk.student?.user)}
                            </div>
                            <div className="font-mono-num truncate text-[11px] text-muted">
                              {tk.seat ? `${tk.row || ""}#${tk.seat}` : "—"}
                            </div>
                          </TableCell>
                          <TableCell nowrap={false} className="px-3 py-2">
                            <div className="truncate text-xs text-foreground">
                              {tk.dawarat?.module || tk.dawarat?.name || tk.title || "—"}
                            </div>
                          </TableCell>
                          <TableCell nowrap={false} className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-1">
                              <StatusBadge
                                tone={
                                  tk.status === "paid"
                                    ? "success"
                                    : tk.status === "waiting"
                                      ? "warning"
                                      : "danger"
                                }
                              >
                                {translateStatus(tk.status || "waiting")}
                              </StatusBadge>
                              <span className="font-mono-num text-[11px] font-medium text-foreground">
                                {formatCurrency(netPrice, "DZD")}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell align="end" className="px-3 py-2">
                            <div className="inline-flex items-center justify-end gap-1">
                              {tk.status === "waiting" ? (
                                <ActionButton
                                  type="button"
                                  size="xs"
                                  variant="success"
                                  dataLabel={`desk-pay-ticket-${tk.id}`}
                                  loading={isBusy}
                                  disabled={Boolean(ticketBusyId)}
                                  onClick={() => handlePayTicket(tk)}
                                >
                                  {t("pay")}
                                </ActionButton>
                              ) : null}
                              {tk.status === "waiting" ? (
                                <IconButton
                                  size="sm"
                                  tone="danger"
                                  disabled={Boolean(ticketBusyId)}
                                  dataLabel={`desk-cancel-ticket-${tk.id}`}
                                  aria-label={t("cancelTicket", { defaultValue: "Cancel ticket" })}
                                  onClick={() => handleCancelTicket(tk)}
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </IconButton>
                              ) : null}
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

          {/* Bottom: Dawarat Multi-Teacher Planned Payouts */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/60 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <Banknote className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <h3 className="truncate text-xs font-semibold text-foreground">
                  {t("deskDawaratPayoutsTitle", {
                    defaultValue: "Dawarat Multi-Teacher Planned Payouts",
                  })}
                </h3>
              </div>
              <ActionButton
                type="button"
                variant="outline"
                size="xs"
                dataLabel="desk-export-dawarat-payouts"
                loading={isExporting}
                onClick={handleExportCsv}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("payoutExportExcelCsv", { defaultValue: "Export Excel / CSV" })}</span>
              </ActionButton>
            </div>

            <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
              <Table className="w-full min-w-[560px] table-fixed" data-label="desk-dawarat-payouts-table">
                <TableHead className="sticky top-0 z-10">
                  <TableRow tone="group">
                    <TableHeaderCell className="w-[30%] px-3 py-2">
                      {t("roleTeacher")}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[18%] px-3 py-2">
                      {t("grossCollected")}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[18%] px-3 py-2">
                      {t("earnedTotal")}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[18%] px-3 py-2">
                      {t("unpaidBalance")}
                    </TableHeaderCell>
                    <TableHeaderCell align="end" className="w-[16%] px-3 py-2">
                      {t("commonActions")}
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {payoutRows.length === 0 ? (
                    <TableEmptyRow colSpan={5}>
                      {t("deskNoDawaratPayouts", {
                        defaultValue: "No Dawarat teacher payouts computed yet.",
                      })}
                    </TableEmptyRow>
                  ) : (
                    payoutRows.map((row) => {
                      const unpaid = Number(row?.unpaid_balance ?? 0);
                      const canSettle = unpaid > 0 && Boolean(row?.unpaid_items?.length);
                      return (
                        <TableRow key={row.recipient_key || row.recipient_teacher_id}>
                          <TableCell nowrap={false} className="px-3 py-2">
                            <div className="truncate text-xs font-medium text-foreground">
                              {row.recipient_name || "—"}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono-num px-3 py-2 text-xs text-muted">
                            {formatCurrency(row.gross_collected ?? 0, "DZD")}
                          </TableCell>
                          <TableCell className="font-mono-num px-3 py-2 text-xs font-medium text-foreground">
                            {formatCurrency(row.earned_total ?? 0, "DZD")}
                          </TableCell>
                          <TableCell className="px-3 py-2">
                            <StatusBadge
                              tone={unpaid > 0 ? "warning" : "success"}
                              className="font-mono-num"
                            >
                              {formatCurrency(unpaid, "DZD")}
                            </StatusBadge>
                          </TableCell>
                          <TableCell align="end" className="px-3 py-2">
                            {canSettle ? (
                              <ActionButton
                                type="button"
                                size="xs"
                                variant="primary"
                                dataLabel={`desk-settle-dawarat-${row.recipient_key}`}
                                onClick={() => openSettleDialog(row)}
                              >
                                {t("settlePayout")}
                              </ActionButton>
                            ) : (
                              <StatusBadge tone="success">
                                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{translateStatus("paid")}</span>
                              </StatusBadge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </section>

        {/* Right: Selected Dawarat Quick Info & Summary */}
        <section className="flex min-h-0 flex-col gap-3 overflow-hidden lg:col-span-3">
          <div className="shrink-0 grid grid-cols-1 gap-2 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">
                {t("deskActiveWorkshopsKpi", { defaultValue: "Active Workshops" })}
              </span>
              <span className="font-mono-num font-semibold text-foreground">
                {summaryStats.workshopsCount}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">
                {t("deskWaitingTicketsKpi", { defaultValue: "Waiting Tickets" })}
              </span>
              <StatusBadge tone={summaryStats.waitingTickets > 0 ? "warning" : "success"} className="font-mono-num">
                {summaryStats.waitingTickets}
              </StatusBadge>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">
                {t("deskUnpaidDawaratPayoutsKpi", { defaultValue: "Unpaid Teacher Payouts" })}
              </span>
              <span className="font-mono-num font-semibold text-primary">
                {formatCurrency(summaryStats.unpaidPayoutsTotal, "DZD")}
              </span>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
            {selectedWorkshop ? (
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden">
                <div className="space-y-1">
                  <StatusBadge tone="primary">
                    {selectedWorkshop.level
                      ? `${selectedWorkshop.level.education || ""} ${selectedWorkshop.level.year || ""}`.trim()
                      : t("dawarat")}
                  </StatusBadge>
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {[selectedWorkshop.module, selectedWorkshop.name].filter(Boolean).join(" · ")}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-muted">
                    <GraduationCap className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">
                      {formatTeacherName(selectedWorkshop.teacher?.user)}
                    </span>
                  </div>
                </div>

                {/* Seat Counter */}
                <div className="rounded-[18px] border border-md-outline-variant bg-md-surface-low p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{t("availablePlaces")}</span>
                    </span>
                    <span className="font-mono-num font-semibold text-foreground">
                      {selectedSeats.remaining} / {selectedSeats.capacity}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-md-surface-container">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${occupancyPct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                    <span className="font-mono-num">
                      {occupiedSeats} {t("deskReservedSeats", { defaultValue: "reserved" })}
                    </span>
                    <span className="font-mono-num">
                      {formatCurrency(selectedWorkshop.price_per_month ?? 0, "DZD")}
                    </span>
                  </div>
                </div>

                {/* Quick Info */}
                <div className="space-y-2 text-xs">
                  {selectedWorkshop.amphi?.name ? (
                    <div className="flex items-center justify-between rounded-xl border border-md-outline-variant px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 text-muted">
                        <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t("deskRoomLabel", { defaultValue: "Room / Amphi" })}</span>
                      </span>
                      <span className="font-medium text-foreground">
                        {selectedWorkshop.amphi.name}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between rounded-xl border border-md-outline-variant px-3 py-2">
                    <span className="text-muted">{t("fixedSessionsCount")}</span>
                    <span className="font-mono-num font-medium text-foreground">
                      {t("sessionsUnit", { count: Number(selectedWorkshop.nb_session ?? 0) })}
                    </span>
                  </div>
                </div>

                {/* Sessions list */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-foreground">
                    {t("deskWorkshopScheduleTitle", { defaultValue: "Scheduled Sessions" })}
                  </div>
                  {(selectedWorkshop.sessions ?? []).length === 0 ? (
                    <p className="text-xs text-muted">
                      {t("deskNoWorkshopSessions", {
                        defaultValue: "No sessions scheduled yet.",
                      })}
                    </p>
                  ) : (
                    (selectedWorkshop.sessions ?? []).map((sess) => {
                      const isSelectedDay =
                        selectedDate && String(sess.starts_at || "").startsWith(selectedDate);
                      return (
                        <div
                          key={sess.id}
                          className={`rounded-xl border px-3 py-2 text-xs ${
                            isSelectedDay
                              ? "border-primary/40 bg-md-primary-container/40"
                              : "border-md-outline-variant bg-md-surface-low/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num inline-flex items-center gap-1 text-foreground">
                              <Calendar className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                              <span>
                                {sess.starts_at
                                  ? new Date(sess.starts_at).toLocaleString(dateLocale, {
                                      dateStyle: "short",
                                      timeStyle: "short",
                                    })
                                  : "—"}
                              </span>
                            </span>
                            {sess.classroom ? (
                              <span className="truncate text-[11px] text-muted">
                                {sess.classroom}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <EmptyState
                title={t("deskSelectWorkshopTitle", { defaultValue: "Select a workshop" })}
                description={t("deskSelectWorkshopDesc", {
                  defaultValue: "Choose a Dawarat workshop to inspect seat capacity and schedule.",
                })}
                className="my-auto border-none bg-transparent"
              />
            )}
          </div>
        </section>
      </div>
    </SafeBoundary>
  );
}

export default DeskDawaratPortal;
