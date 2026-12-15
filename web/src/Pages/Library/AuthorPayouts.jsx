import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Ban,
  Banknote,
  CheckCircle2,
  Coins,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Receipt,
  RefreshCw,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, KpiCard, StatusBadge } from "@/Components/UI/Primitives";
import { downloadApiCsv, downloadCsvRows } from "@/utils/exportCsv.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";

function normalizeArray(res, nestedKey) {
  if (Array.isArray(res)) return res;
  if (nestedKey && Array.isArray(res?.[nestedKey])) return res[nestedKey];
  if (nestedKey && Array.isArray(res?.data?.[nestedKey])) return res.data[nestedKey];
  if (Array.isArray(res?.data?.data)) return res.data.data;
  if (Array.isArray(res?.data)) return res.data;
  return [];
}

function formatDateTime(value, locale) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function getPaymentMethodLabel(method, t) {
  const key = String(method || "cash").toLowerCase();
  if (key === "bank_transfer") return t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" });
  if (key === "ccp") return t("paymentMethodCcp", { defaultValue: "CCP / Postal" });
  if (key === "card") return t("paymentMethodCard", { defaultValue: "Card" });
  return t("paymentMethodCash", { defaultValue: "Cash" });
}

export function AuthorPayouts() {
  const { t, i18n } = useTranslation();
  const dateLocale =
    i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";

  const [authors, setAuthors] = useState([]);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [balanceFilter, setBalanceFilter] = useState("all");

  const [settleOpen, setSettleOpen] = useState(false);
  const [activeAuthor, setActiveAuthor] = useState(null);
  const [selectedSourceIds, setSelectedSourceIds] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [settleError, setSettleError] = useState("");
  const [isSettling, setIsSettling] = useState(false);
  const [lastSettled, setLastSettled] = useState(null);
  const [voidingId, setVoidingId] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  const settlingRef = useRef(false);
  const requestIdRef = useRef(0);

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const [previewRes, historyRes] = await Promise.all([
        api.get("/payouts/preview", { params: { category: "library_author" }, silent: true }),
        api.get("/payouts", { params: { category: "library_author" }, silent: true }),
      ]);
      if (reqId !== requestIdRef.current) return;

      const previewRows = normalizeArray(previewRes?.data, "recipients");
      const historyRows = normalizeArray(historyRes?.data, "payouts").filter(
        (row) => !row?.category || row.category === "library_author"
      );

      setAuthors(previewRows);
      setHistory(historyRows);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(extractApiErrors(err).message);
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadData();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadData]);

  const totals = useMemo(() => {
    return authors.reduce(
      (acc, row) => {
        acc.gross += Number(row?.gross_collected ?? 0);
        acc.earned += Number(row?.earned_total ?? 0);
        acc.paid += Number(row?.already_paid ?? 0);
        acc.unpaid += Number(row?.unpaid_balance ?? 0);
        return acc;
      },
      { gross: 0, earned: 0, paid: 0, unpaid: 0 }
    );
  }, [authors]);

  const filteredAuthors = useMemo(() => {
    const term = search.trim().toLowerCase();
    return authors.filter((row) => {
      const unpaid = Number(row?.unpaid_balance ?? 0);
      if (balanceFilter === "unpaid" && unpaid <= 0) return false;
      if (balanceFilter === "settled" && unpaid > 0) return false;
      if (!term) return true;
      const name = String(row?.recipient_name ?? "").toLowerCase();
      const type = String(row?.recipient_type ?? "").toLowerCase();
      return name.includes(term) || type.includes(term);
    });
  }, [authors, balanceFilter, search]);

  const authorReferenceMap = useMemo(() => {
    const map = {};
    for (const payout of history) {
      if (payout?.status !== "paid") continue;
      const key = String(payout?.recipient_name ?? "").trim().toLowerCase();
      if (!key) continue;
      if (!map[key]) map[key] = [];
      if (payout?.reference_code) {
        map[key].push(payout.reference_code);
      }
    }
    return map;
  }, [history]);

  const openSettleDialog = useCallback((author) => {
    const unpaidItems = Array.isArray(author?.unpaid_items) ? author.unpaid_items : [];
    setActiveAuthor(author);
    setSelectedSourceIds(unpaidItems.map((item) => item.source_id));
    setPaymentMethod("cash");
    setNotes("");
    setSettleError("");
    setSettleOpen(true);
  }, []);

  const closeSettleDialog = useCallback(() => {
    if (isSettling) return;
    setSettleOpen(false);
    setActiveAuthor(null);
    setSelectedSourceIds([]);
    setSettleError("");
  }, [isSettling]);

  const toggleItemSelection = useCallback((sourceId) => {
    setSelectedSourceIds((prev) =>
      prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId]
    );
  }, []);

  const activeItems = useMemo(
    () => (Array.isArray(activeAuthor?.unpaid_items) ? activeAuthor.unpaid_items : []),
    [activeAuthor]
  );

  const selectedItems = useMemo(
    () => activeItems.filter((item) => selectedSourceIds.includes(item.source_id)),
    [activeItems, selectedSourceIds]
  );

  const selectedTotals = useMemo(
    () =>
      selectedItems.reduce(
        (acc, item) => {
          acc.gross += Number(item?.gross_amount ?? 0);
          acc.payout += Number(item?.payout_amount ?? 0);
          return acc;
        },
        { gross: 0, payout: 0 }
      ),
    [selectedItems]
  );

  const handleSettle = async (e) => {
    e?.preventDefault();
    if (!activeAuthor || settlingRef.current) return;

    if (selectedItems.length === 0 || selectedTotals.payout <= 0) {
      setSettleError(
        t("selectAtLeastOneRoyaltyItem", {
          defaultValue: "Select at least one unpaid royalty line item to settle.",
        })
      );
      return;
    }

    settlingRef.current = true;
    setIsSettling(true);
    setSettleError("");

    try {
      const payload = {
        category: "library_author",
        recipient_key: activeAuthor.recipient_key,
        recipient_type: activeAuthor.recipient_type || "author",
        recipient_teacher_id: activeAuthor.recipient_teacher_id || null,
        recipient_name: activeAuthor.recipient_name,
        department_id: activeAuthor.department_id || null,
        payment_method: paymentMethod,
        notes: notes.trim() || null,
        items: selectedItems,
      };
      const res = await api.post("/payouts/settle", payload);
      const created = res?.data?.payout ?? res?.data?.data ?? res?.data ?? {};
      const refCode = created?.reference_code || "";

      setLastSettled({
        reference_code: refCode,
        recipient_name: activeAuthor.recipient_name,
        payout_amount: created?.payout_amount ?? selectedTotals.payout,
      });

      notifySuccess(
        refCode
          ? t("authorPayoutSettledWithRef", {
              defaultValue: "Author payout settled ({{ref}}).",
              ref: refCode,
            })
          : t("authorPayoutSettled", { defaultValue: "Author payout settled successfully." })
      );

      setSettleOpen(false);
      setActiveAuthor(null);
      setSelectedSourceIds([]);
      await loadData();
    } catch (err) {
      const extracted = extractApiErrors(err);
      setSettleError(extracted.message);
      notifyError(extracted.message);
    } finally {
      settlingRef.current = false;
      setIsSettling(false);
    }
  };

  const handleVoid = useCallback(
    async (payout) => {
      if (!payout?.id || voidingId) return;
      const confirmed = await confirmAction({
        title: t("voidPayoutTitle", { defaultValue: "Void this payout?" }),
        text: t("voidPayoutConfirmText", {
          defaultValue:
            "Voiding {{ref}} will reverse the ledger entry and release its items back to unpaid balance.",
          ref: payout.reference_code || payout.id,
        }),
        confirmText: t("voidPayoutAction", { defaultValue: "Yes, void payout" }),
        cancelText: t("cancel"),
      });
      if (!confirmed) return;

      setVoidingId(payout.id);
      try {
        await api.post(`/payouts/${payout.id}/void`);
        notifySuccess(
          t("payoutVoidedSuccess", { defaultValue: "Payout voided and items released." })
        );
        await loadData();
      } catch (err) {
        notifyError(extractApiErrors(err).message);
      } finally {
        setVoidingId(null);
      }
    },
    [loadData, t, voidingId]
  );

  const handleExportSummaryCsv = () => {
    const headers = [
      t("author", { defaultValue: "Author" }),
      t("authorTypeCol", { defaultValue: "Type" }),
      t("grossSalesCol", { defaultValue: "Gross Sales (DZD)" }),
      t("authorEarnedCol", { defaultValue: "Author Earned (DZD)" }),
      t("alreadyPaidCol", { defaultValue: "Already Paid (DZD)" }),
      t("unpaidBalanceCol", { defaultValue: "Unpaid Balance (DZD)" }),
      t("status", { defaultValue: "Status" }),
    ];

    const rows = filteredAuthors.map((row) => {
      const unpaid = Number(row?.unpaid_balance ?? 0);
      return [
        row?.recipient_name || "—",
        row?.recipient_type === "teacher"
          ? t("ownershipSchoolTeacher", { defaultValue: "School Teacher Author" })
          : t("ownershipExternalAuthor", { defaultValue: "External Author" }),
        Number(row?.gross_collected ?? 0).toFixed(2),
        Number(row?.earned_total ?? 0).toFixed(2),
        Number(row?.already_paid ?? 0).toFixed(2),
        unpaid.toFixed(2),
        unpaid > 0 ? translateStatus("unpaid") : translateStatus("paid"),
      ];
    });

    downloadCsvRows("library-author-royalties.csv", headers, rows);
    notifySuccess(t("authorRoyaltiesExported", { defaultValue: "Author royalties CSV exported." }));
  };

  const handleExportHistoryCsv = async () => {
    setIsExporting(true);
    try {
      const probe = await api.get("/payouts/export", {
        params: { category: "library_author" },
        responseType: "blob",
        silent: true,
      });
      if (probe?.data && probe.data.size > 0) {
        await downloadApiCsv(
          api,
          "/payouts/export",
          { category: "library_author" },
          "library-author-payouts.csv"
        );
        notifySuccess(t("authorRoyaltiesExported", { defaultValue: "Author royalties CSV exported." }));
        return;
      }
    } catch {
      // Fallback cleanly to client-side Excel BOM CSV export below.
    } finally {
      setIsExporting(false);
    }

    const headers = [
      t("payoutReferenceCol", { defaultValue: "Reference" }),
      t("author", { defaultValue: "Author" }),
      t("grossSalesCol", { defaultValue: "Gross Sales (DZD)" }),
      t("payoutAmountCol", { defaultValue: "Payout Amount (DZD)" }),
      t("paymentMethodLabel", { defaultValue: "Payment Method" }),
      t("status", { defaultValue: "Status" }),
      t("paidAtCol", { defaultValue: "Paid At" }),
      t("notes", { defaultValue: "Notes" }),
    ];
    const rows = history.map((p) => [
      p?.reference_code || "—",
      p?.recipient_name || "—",
      Number(p?.gross_amount ?? 0).toFixed(2),
      Number(p?.payout_amount ?? 0).toFixed(2),
      getPaymentMethodLabel(p?.payment_method, t),
      translateStatus(p?.status || "paid"),
      formatDateTime(p?.paid_at || p?.created_at, dateLocale),
      p?.notes || "",
    ]);
    downloadCsvRows("library-author-payouts-history.csv", headers, rows);
    notifySuccess(t("authorRoyaltiesExported", { defaultValue: "Author royalties CSV exported." }));
  };

  const authorColumns = useMemo(
    () => [
      {
        key: "recipient_name",
        header: t("author", { defaultValue: "Author" }),
        render: (row) => {
          const isTeacher = row?.recipient_type === "teacher";
          const refs =
            authorReferenceMap[String(row?.recipient_name ?? "").trim().toLowerCase()] || [];
          return (
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-foreground">{row?.recipient_name || "—"}</span>
                <StatusBadge tone={isTeacher ? "primary" : "warning"}>
                  {isTeacher ? (
                    <GraduationCap className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <User className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>
                    {isTeacher
                      ? t("ownershipSchoolTeacher", { defaultValue: "School Teacher Author" })
                      : t("ownershipExternalAuthor", { defaultValue: "External Author" })}
                  </span>
                </StatusBadge>
              </div>
              {refs.length > 0 ? (
                <span className="font-mono-num text-[11px] text-muted">
                  {t("latestPayoutRef", { defaultValue: "Latest ref:" })} {refs[0]}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        key: "gross_collected",
        header: t("grossSalesCol", { defaultValue: "Gross Sales" }),
        mono: true,
        render: (row) => formatCurrency(row?.gross_collected ?? 0, "DZD"),
      },
      {
        key: "earned_total",
        header: t("authorEarnedCol", { defaultValue: "Author Earned" }),
        mono: true,
        cellClassName: "font-semibold",
        render: (row) => formatCurrency(row?.earned_total ?? 0, "DZD"),
      },
      {
        key: "already_paid",
        header: t("alreadyPaidCol", { defaultValue: "Already Paid" }),
        mono: true,
        cellClassName: "text-muted",
        render: (row) => formatCurrency(row?.already_paid ?? 0, "DZD"),
      },
      {
        key: "unpaid_balance",
        header: t("unpaidBalanceCol", { defaultValue: "Unpaid Royalty Balance" }),
        mono: true,
        render: (row) => {
          const unpaid = Number(row?.unpaid_balance ?? 0);
          return (
            <StatusBadge tone={unpaid > 0 ? "warning" : "success"} className="font-mono-num">
              {formatCurrency(unpaid, "DZD")}
            </StatusBadge>
          );
        },
      },
      {
        key: "actions",
        header: t("commonActions"),
        type: "actions",
        align: "end",
        render: (row) => {
          const unpaid = Number(row?.unpaid_balance ?? 0);
          const itemCount = Array.isArray(row?.unpaid_items) ? row.unpaid_items.length : 0;
          const canSettle = unpaid > 0 && itemCount > 0;
          return canSettle ? (
            <ActionButton
              type="button"
              variant="primary"
              size="sm"
              dataLabel={`settle-author-${row.recipient_key}`}
              onClick={() => openSettleDialog(row)}
            >
              <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("settleAuthorPayout", { defaultValue: "Settle Payout" })}</span>
            </ActionButton>
          ) : (
            <StatusBadge tone="success">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>{t("allSettledBadge", { defaultValue: "Settled" })}</span>
            </StatusBadge>
          );
        },
      },
    ],
    [authorReferenceMap, openSettleDialog, t]
  );

  const historyColumns = useMemo(
    () => [
      {
        key: "reference_code",
        header: t("payoutReferenceCol", { defaultValue: "Reference" }),
        render: (row) => (
          <StatusBadge tone="primary" className="font-mono-num">
            {row?.reference_code || "—"}
          </StatusBadge>
        ),
      },
      {
        key: "recipient_name",
        header: t("author", { defaultValue: "Author" }),
        cellClassName: "font-semibold",
        render: (row) => row?.recipient_name || "—",
      },
      {
        key: "gross_amount",
        header: t("grossSalesCol", { defaultValue: "Gross Sales" }),
        mono: true,
        cellClassName: "text-muted",
        render: (row) => formatCurrency(row?.gross_amount ?? 0, "DZD"),
      },
      {
        key: "payout_amount",
        header: t("payoutAmountCol", { defaultValue: "Payout Amount" }),
        mono: true,
        cellClassName: "font-semibold text-primary",
        render: (row) => formatCurrency(row?.payout_amount ?? 0, "DZD"),
      },
      {
        key: "payment_method",
        header: t("paymentMethodLabel", { defaultValue: "Method" }),
        render: (row) => getPaymentMethodLabel(row?.payment_method, t),
      },
      {
        key: "status",
        header: t("status"),
        render: (row) => (
          <StatusBadge tone={row?.status === "voided" ? "danger" : "success"} className="capitalize">
            {translateStatus(row?.status || "paid")}
          </StatusBadge>
        ),
      },
      {
        key: "paid_at",
        header: t("paidAtCol", { defaultValue: "Paid At" }),
        cellClassName: "text-muted",
        render: (row) => formatDateTime(row?.paid_at || row?.created_at, dateLocale),
      },
      {
        key: "actions",
        header: t("commonActions"),
        type: "actions",
        align: "end",
        render: (row) =>
          row?.status === "paid" ? (
            <IconButton
              tone="danger"
              size="sm"
              dataLabel={`void-author-payout-${row.id}`}
              loading={voidingId === row.id}
              disabled={Boolean(voidingId)}
              onClick={() => handleVoid(row)}
              aria-label={t("voidPayout", { defaultValue: "Void payout" })}
              title={t("voidPayout", { defaultValue: "Void payout" })}
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
            </IconButton>
          ) : (
            <span className="text-xs text-muted">—</span>
          ),
      },
    ],
    [dateLocale, handleVoid, t, voidingId]
  );

  const existingRefsForActiveAuthor = useMemo(() => {
    if (!activeAuthor?.recipient_name) return [];
    const key = String(activeAuthor.recipient_name).trim().toLowerCase();
    return authorReferenceMap[key] || [];
  }, [activeAuthor, authorReferenceMap]);

  return (
    <div className="space-y-6">
      <Dialog
        open={Boolean(settleOpen && activeAuthor)}
        onClose={closeSettleDialog}
        size="lg"
        dataLabel="settle-author-payout-dialog"
        title={t("settleAuthorPayoutDialogTitle", { defaultValue: "Settle Author Payout" })}
        subtitle={activeAuthor?.recipient_name || undefined}
        closeLabel={t("close")}
      >
        {activeAuthor ? (
          <form onSubmit={handleSettle} className="space-y-5">
            <FormErrorBanner message={settleError} />

            {existingRefsForActiveAuthor.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3 text-xs text-muted">
                <Receipt className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  {t("previousSettledRefsNote", {
                    defaultValue: "Previous settled payouts (double payout blocked per item):",
                  })}
                </span>
                {existingRefsForActiveAuthor.slice(0, 3).map((ref) => (
                  <StatusBadge key={ref} tone="neutral" className="font-mono-num">
                    {ref}
                  </StatusBadge>
                ))}
              </div>
            ) : null}

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {t("unpaidOrderItemsTitle", {
                    defaultValue: "Unpaid Paid-Order Royalty Items ({{count}})",
                    count: activeItems.length,
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-label="select-all-royalty-items"
                    onClick={() => setSelectedSourceIds(activeItems.map((i) => i.source_id))}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {t("selectAllItems", { defaultValue: "Select all" })}
                  </button>
                  <button
                    type="button"
                    data-label="clear-royalty-items"
                    onClick={() => setSelectedSourceIds([])}
                    className="text-xs font-medium text-muted hover:underline"
                  >
                    {t("clearSelection", { defaultValue: "Clear" })}
                  </button>
                </div>
              </div>

              <div className="max-h-60 divide-y divide-border overflow-y-auto rounded-[20px] border border-md-outline-variant bg-md-surface-lowest">
                {activeItems.map((item) => {
                  const checked = selectedSourceIds.includes(item.source_id);
                  return (
                    <label
                      key={item.source_id}
                      className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-md-surface-low"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          data-label={`royalty-item-${item.source_id}`}
                          onChange={() => toggleItemSelection(item.source_id)}
                          className="h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">
                            {item.product_name || t("product")}
                          </div>
                          <div className="text-[11px] text-muted">
                            {t("qtyLabel", { defaultValue: "Qty" })}: {item.qte ?? 1} ·{" "}
                            {t("grossSalesCol", { defaultValue: "Gross Sales" })}:{" "}
                            {formatCurrency(item.gross_amount ?? 0, "DZD")}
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-foreground">
                  {t("paymentMethodLabel", { defaultValue: "Payment Method" })}
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "cash", label: t("paymentMethodCash", { defaultValue: "Cash" }) },
                    { id: "bank_transfer", label: t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" }) },
                    { id: "ccp", label: t("paymentMethodCcp", { defaultValue: "CCP / Postal" }) },
                    { id: "card", label: t("paymentMethodCard", { defaultValue: "Card" }) },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      data-label={`payout-method-${m.id}`}
                      aria-pressed={paymentMethod === m.id}
                      onClick={() => setPaymentMethod(m.id)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-[border-radius,background-color] active:rounded-xl ${
                        paymentMethod === m.id
                          ? "border-primary/40 bg-md-secondary-container text-md-on-secondary-container"
                          : "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="author-payout-notes" className="mb-1.5 block text-xs font-medium text-foreground">
                  {t("notes")}
                </label>
                <input
                  id="author-payout-notes"
                  data-label="payout-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("payoutNotesPlaceholder", { defaultValue: "Optional receipt or transfer reference" })}
                  className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
              <div className="space-y-0.5">
                <div className="text-xs text-muted">
                  {t("selectedRoyaltySummary", {
                    defaultValue: "{{count}} item(s) · Gross {{gross}}",
                    count: selectedItems.length,
                    gross: formatCurrency(selectedTotals.gross, "DZD"),
                  })}
                </div>
                <div className="font-mono-num text-base font-bold text-primary">
                  {t("totalPayoutDue", {
                    defaultValue: "Total Payout: {{amount}}",
                    amount: formatCurrency(selectedTotals.payout, "DZD"),
                  })}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ActionButton
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={closeSettleDialog}
                  disabled={isSettling}
                >
                  {t("cancel")}
                </ActionButton>
                <ActionButton
                  type="submit"
                  variant="primary"
                  size="md"
                  dataLabel="confirm-settle-author-payout"
                  loading={isSettling}
                  loadingText={t("saving")}
                  disabled={selectedItems.length === 0 || selectedTotals.payout <= 0}
                >
                  <Banknote className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("confirmSettlePayoutBtn", { defaultValue: "Confirm & Settle" })}</span>
                </ActionButton>
              </div>
            </div>
          </form>
        ) : null}
      </Dialog>

      {lastSettled ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {t("lastSettledBanner", {
                defaultValue: "Settled payout for {{name}} ({{amount}}) — Reference:",
                name: lastSettled.recipient_name,
                amount: formatCurrency(lastSettled.payout_amount, "DZD"),
              })}
            </span>
            {lastSettled.reference_code ? (
              <StatusBadge tone="success" className="font-mono-num">
                {lastSettled.reference_code}
              </StatusBadge>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setLastSettled(null)}
            className="text-xs font-medium underline hover:opacity-80"
          >
            {t("close")}
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label={t("grossSalesPaidOrders", { defaultValue: "Gross Sales (Paid Orders)" })}
          value={formatCurrency(totals.gross, "DZD")}
          icon={Coins}
        />
        <KpiCard
          label={t("totalAuthorEarned", { defaultValue: "Author Royalties Earned" })}
          value={formatCurrency(totals.earned, "DZD")}
          icon={Wallet}
          detailTone="primary"
        />
        <KpiCard
          label={t("alreadyPaidCol", { defaultValue: "Already Paid" })}
          value={formatCurrency(totals.paid, "DZD")}
          icon={CheckCircle2}
          detailTone="success"
        />
        <KpiCard
          label={t("unpaidBalanceCol", { defaultValue: "Unpaid Royalty Balance" })}
          value={formatCurrency(totals.unpaid, "DZD")}
          icon={Banknote}
          detailTone={totals.unpaid > 0 ? "warning" : "success"}
        />
      </div>

      <SafeBoundary title={t("unableToLoadAuthorPayouts", { defaultValue: "Unable to load author royalties" })} onReset={loadData}>
        <DataTable
          title={t("authorPayoutsTitle", { defaultValue: "Author Royalties & Payouts" })}
          subtitle={t("authorPayoutsSubtitle", {
            defaultValue: "Accrued royalties from paid library orders only. Each settled item is locked by reference code.",
          })}
          dataLabel="author-royalties-table"
          headerActions={
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                dataLabel="refresh-author-payouts"
                onClick={loadData}
                disabled={isLoading}
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("commonRetry")}</span>
              </ActionButton>
              <ActionButton
                type="button"
                variant="primary"
                size="sm"
                dataLabel="export-author-payouts-csv"
                onClick={handleExportSummaryCsv}
                disabled={isLoading}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("exportExcelCsv", { defaultValue: "Export Excel / CSV" })}</span>
              </ActionButton>
            </div>
          }
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t("searchAuthorsPlaceholder", { defaultValue: "Search authors..." })}
          searchId="author-payouts-search"
          toolbar={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "all", label: t("filterAllAuthors", { defaultValue: "All Authors" }) },
                  { id: "unpaid", label: t("filterUnpaidOnly", { defaultValue: "Unpaid Balance" }) },
                  { id: "settled", label: t("filterSettledOnly", { defaultValue: "Settled" }) },
                ].map((chip) => {
                  const active = balanceFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      data-label={`author-filter-${chip.id}`}
                      aria-pressed={active}
                      onClick={() => setBalanceFilter(chip.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-primary/40 bg-md-secondary-container text-md-on-secondary-container"
                          : "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
              <StatusBadge tone="info">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("paidOrdersOnlyBadge", { defaultValue: "Paid orders only" })}</span>
              </StatusBadge>
            </div>
          }
          columns={authorColumns}
          data={filteredAuthors}
          rowKey={(row, idx) => row?.recipient_key ?? idx}
          loading={isLoading}
          skeletonRows={4}
          error={error}
          onRetry={loadData}
          retryLabel={t("commonRetry")}
          emptyTitle={t("noAuthorRoyaltiesTitle", { defaultValue: "No author royalties yet" })}
          emptyDescription={t("noAuthorRoyaltiesDesc", {
            defaultValue: "Assign a school teacher or external author with a royalty cut to products, then mark orders as paid.",
          })}
        />
      </SafeBoundary>

      <SafeBoundary title={t("unableToLoadPayoutHistory", { defaultValue: "Unable to load payout history" })} onReset={loadData}>
        <DataTable
          title={t("authorPayoutHistoryTitle", { defaultValue: "Historical Author Payouts Log" })}
          subtitle={t("authorPayoutHistorySubtitle", {
            defaultValue: "Traced ledger settlements with immutable reference codes.",
          })}
          dataLabel="author-payouts-history-table"
          headerActions={
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              dataLabel="export-author-payouts-history-csv"
              onClick={handleExportHistoryCsv}
              loading={isExporting}
              disabled={isLoading}
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("exportExcelCsv", { defaultValue: "Export Excel / CSV" })}</span>
            </ActionButton>
          }
          columns={historyColumns}
          data={history}
          rowKey={(row, idx) => row?.id ?? row?.reference_code ?? idx}
          loading={isLoading}
          skeletonRows={3}
          emptyTitle={t("noAuthorPayoutHistoryTitle", { defaultValue: "No settled payouts yet" })}
          emptyDescription={t("noAuthorPayoutHistoryDesc", {
            defaultValue: "Settled author payouts will appear here with reference codes and ledger status.",
          })}
        />
      </SafeBoundary>
    </div>
  );
}
