import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Banknote,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  Package,
  RefreshCw,
  ShoppingBag,
  User,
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
import { fetchOrders, payOrder } from "@/services/orders.js";
import { exportPayoutsCsv, previewPayouts, settlePayout } from "@/services/payouts.js";
import { fetchProducts } from "@/services/products.js";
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

function getQuantityTone(qte) {
  const qty = Number(qte ?? 0);
  if (qty <= 0) return "danger";
  if (qty <= 5) return "warning";
  return "neutral";
}

function getOwnershipInfo(product, t) {
  const type = product?.ownership_type || "school";
  if (type === "school") {
    return {
      tone: "neutral",
      label: t("ownershipSchoolOwned", { defaultValue: "School-Owned" }),
      authorName: null,
      cutLabel: null,
    };
  }
  const teacherUser = product?.author_teacher?.user ?? product?.authorTeacher?.user;
  const authorName =
    type === "teacher"
      ? [teacherUser?.firstname, teacherUser?.lastname].filter(Boolean).join(" ") ||
        t("ownershipSchoolTeacher", { defaultValue: "School Teacher Author" })
      : product?.author_name || t("ownershipExternalAuthor", { defaultValue: "External Author" });

  const cutVal = product?.author_cut_value;
  const cutType = product?.author_cut_type || "percentage";
  const cutLabel =
    cutVal !== null && cutVal !== undefined && cutVal !== ""
      ? cutType === "fixed"
        ? `${formatCurrency(cutVal, "DZD")} / ${t("unitShort", { defaultValue: "unit" })}`
        : `${Number(cutVal)}%`
      : null;

  return {
    tone: type === "teacher" ? "primary" : "warning",
    label: authorName,
    authorName,
    cutLabel,
  };
}

function formatClientName(order) {
  return (
    [order?.client?.user?.firstname, order?.client?.user?.lastname]
      .filter(Boolean)
      .join(" ") ||
    order?.client?.name ||
    "—"
  );
}

function formatPaymentMethodLabel(method, t) {
  const key = String(method || "cash").toLowerCase();
  if (key === "bank_transfer") return t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" });
  if (key === "ccp") return t("paymentMethodCcp", { defaultValue: "CCP / Postal" });
  if (key === "card") return t("paymentMethodCard", { defaultValue: "Card" });
  return t("paymentMethodCash", { defaultValue: "Cash" });
}

export function DeskLibraryPortal({ activeDepartmentId }) {
  const { t, i18n } = useTranslation();
  const dateLocale =
    i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [productSearch, setProductSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [selectedProductId, setSelectedProductId] = useState(null);

  const [orderFilter, setOrderFilter] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderBusyId, setOrderBusyId] = useState(null);

  const [settleAuthor, setSettleAuthor] = useState(null);
  const [selectedSourceIds, setSelectedSourceIds] = useState([]);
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
      const [productsRes, ordersRes, authorsRes] = await Promise.all([
        fetchProducts({ perPage: 50, ...deptParam }),
        fetchOrders({ sortBy: "created_at", sortDirection: "desc" }),
        previewPayouts({ category: "library_author", ...deptParam }),
      ]);
      if (reqId !== requestIdRef.current) return;

      const productList = normalizeArray(productsRes, "data");
      const orderList = normalizeArray(ordersRes, "data");
      const authorList = normalizeArray(authorsRes, "data");

      setProducts(productList);
      setOrders(orderList);
      setAuthors(authorList);

      setSelectedProductId((prev) => {
        if (prev && productList.some((p) => p.id === prev)) return prev;
        return productList[0]?.id ?? null;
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

  const filteredProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === "low" && Number(p.qte ?? 0) > 5) return false;
      if (!term) return true;
      const name = String(p.name || "").toLowerCase();
      const level = String(p.level || "").toLowerCase();
      const author = String(p.author_name || "").toLowerCase();
      return name.includes(term) || level.includes(term) || author.includes(term);
    });
  }, [productSearch, products, stockFilter]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId]
  );

  const filteredOrders = useMemo(() => {
    const term = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter === "pending" && o.status !== "pending") return false;
      if (orderFilter === "paid" && o.status !== "paid" && o.status !== "completed") {
        return false;
      }
      if (!term) return true;
      return formatClientName(o).toLowerCase().includes(term);
    });
  }, [orderFilter, orderSearch, orders]);

  const summaryStats = useMemo(() => {
    const lowStockCount = products.filter((p) => Number(p.qte ?? 0) <= 5).length;
    const pendingOrders = orders.filter((o) => o.status === "pending");
    const pendingTotal = pendingOrders.reduce((sum, o) => sum + Number(o.total ?? 0), 0);
    const unpaidRoyalties = authors.reduce(
      (sum, row) => sum + Number(row?.unpaid_balance ?? 0),
      0
    );
    return {
      totalBooks: products.length,
      lowStockCount,
      pendingCount: pendingOrders.length,
      pendingTotal,
      unpaidRoyalties,
    };
  }, [authors, orders, products]);

  const handlePayOrder = async (order) => {
    if (!order?.id || orderBusyId) return;
    const confirmed = await confirmAction({
      title: t("confirmPaymentTitle", { defaultValue: "Confirm payment?" }),
      text: t("confirmPayOrderText", {
        defaultValue: "Mark order ({{amount}}) as paid?",
        amount: formatCurrency(order.total ?? 0, "DZD"),
      }),
      confirmText: t("yesPayOrder", { defaultValue: "Pay order" }),
      cancelText: t("cancel"),
      icon: "question",
      confirmButtonColor: "#16a34a",
    });
    if (!confirmed) return;

    setOrderBusyId(order.id);
    try {
      await payOrder(order.id, { total: order.total });
      notifySuccess(t("orderPaidSuccess", { defaultValue: "Order paid successfully." }));
      await loadData();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setOrderBusyId(null);
    }
  };

  const openSettleDialog = (authorRow) => {
    const items = Array.isArray(authorRow?.unpaid_items) ? authorRow.unpaid_items : [];
    setSettleAuthor(authorRow);
    setSelectedSourceIds(items.map((item) => item.source_id));
    setPaymentMethod("cash");
    setNotes("");
    setSettleError("");
  };

  const activeItems = useMemo(
    () => (Array.isArray(settleAuthor?.unpaid_items) ? settleAuthor.unpaid_items : []),
    [settleAuthor]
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

  const handleConfirmSettle = async (e) => {
    e?.preventDefault();
    if (!settleAuthor || settlingRef.current) return;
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
      const res = await settlePayout({
        category: "library_author",
        recipient_key: settleAuthor.recipient_key,
        recipient_type: settleAuthor.recipient_type || "author",
        recipient_teacher_id: settleAuthor.recipient_teacher_id || null,
        recipient_name: settleAuthor.recipient_name,
        department_id: settleAuthor.department_id || null,
        payment_method: paymentMethod,
        notes: notes.trim() || null,
        items: selectedItems,
      });
      const created = res?.payout ?? res?.data ?? res ?? {};
      const refCode = created?.reference_code || "";
      notifySuccess(
        refCode
          ? t("authorPayoutSettledWithRef", {
              defaultValue: "Author payout settled ({{ref}}).",
              ref: refCode,
            })
          : t("authorPayoutSettled", { defaultValue: "Author payout settled successfully." })
      );
      setSettleAuthor(null);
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
    const filename = "library-author-payouts.csv";
    try {
      await exportPayoutsCsv({ category: "library_author" }, filename);
      notifySuccess(t("authorRoyaltiesExported", { defaultValue: "Author royalties CSV exported." }));
    } catch {
      const headers = [
        t("author", { defaultValue: "Author" }),
        t("grossCollected"),
        t("earnedTotal"),
        t("alreadyPaid"),
        t("unpaidBalance"),
      ];
      const rows = authors.map((row) => [
        row.recipient_name || "—",
        Number(row.gross_collected ?? 0).toFixed(2),
        Number(row.earned_total ?? 0).toFixed(2),
        Number(row.already_paid ?? 0).toFixed(2),
        Number(row.unpaid_balance ?? 0).toFixed(2),
      ]);
      downloadCsvRows(filename, headers, rows);
      notifySuccess(t("authorRoyaltiesExported", { defaultValue: "Author royalties CSV exported." }));
    } finally {
      setIsExporting(false);
    }
  };

  const selectedOwnership = selectedProduct ? getOwnershipInfo(selectedProduct, t) : null;

  return (
    <SafeBoundary
      title={t("deskLibraryPortalError", { defaultValue: "Unable to load Library portal" })}
      onReset={loadData}
    >
      <Dialog
        open={Boolean(settleAuthor)}
        onClose={() => !isSettling && setSettleAuthor(null)}
        size="lg"
        dataLabel="desk-settle-author-payout-dialog"
        title={t("settleAuthorPayoutDialogTitle", { defaultValue: "Settle Author Payout" })}
        subtitle={settleAuthor?.recipient_name}
        closeLabel={t("close")}
      >
        {settleAuthor ? (
          <form onSubmit={handleConfirmSettle} className="space-y-4">
            <FormErrorBanner message={settleError} />

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  {t("unpaidOrderItemsTitle", {
                    defaultValue: "Unpaid Paid-Order Royalty Items ({{count}})",
                    count: activeItems.length,
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSourceIds(activeItems.map((i) => i.source_id))}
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

              <div className="max-h-52 divide-y divide-border overflow-y-auto rounded-[20px] border border-md-outline-variant bg-md-surface-lowest">
                {activeItems.map((item) => {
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
                          onChange={() =>
                            setSelectedSourceIds((prev) =>
                              prev.includes(item.source_id)
                                ? prev.filter((id) => id !== item.source_id)
                                : [...prev, item.source_id]
                            )
                          }
                          className="h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">
                            {item.product_name || t("product")}
                          </div>
                          <div className="text-[11px] text-muted">
                            {t("qtyLabel", { defaultValue: "Qty" })}: {item.qte ?? 1} ·{" "}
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
                      data-label={`desk-library-method-${method}`}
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
                <label htmlFor="desk-library-notes" className="mb-1.5 block text-xs font-medium text-foreground">
                  {t("notes")}
                </label>
                <input
                  id="desk-library-notes"
                  data-label="desk-library-payout-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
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
                    count: selectedItems.length,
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
                  onClick={() => setSettleAuthor(null)}
                  disabled={isSettling}
                >
                  {t("cancel")}
                </ActionButton>
                <ActionButton
                  type="submit"
                  variant="primary"
                  size="md"
                  dataLabel="desk-confirm-settle-author-payout"
                  loading={isSettling}
                  loadingText={t("saving")}
                  disabled={selectedItems.length === 0 || selectedTotals.payout <= 0}
                >
                  <Banknote className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("settleAuthorPayout", { defaultValue: "Settle Payout" })}</span>
                </ActionButton>
              </div>
            </div>
          </form>
        ) : null}
      </Dialog>

      <div
        data-label="desk-library-portal"
        className="grid min-h-0 grid-cols-1 gap-3 p-3 lg:h-full lg:grid-cols-12 lg:overflow-hidden"
      >
        {/* Left: Searchable School Library Inventory */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest lg:col-span-3">
          <div className="shrink-0 space-y-2 border-b border-md-outline-variant bg-md-surface-low/60 px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display truncate text-sm font-semibold text-foreground">
                {t("deskLibraryInventoryTitle", { defaultValue: "Library Inventory" })}
              </h2>
              <IconButton
                size="sm"
                tone="neutral"
                onClick={loadData}
                loading={isLoading}
                dataLabel="desk-library-refresh"
                aria-label={t("refresh")}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            </div>
            <SearchInput
              id="desk-library-product-search"
              value={productSearch}
              onChange={setProductSearch}
              placeholder={t("deskSearchBooks", { defaultValue: "Search books..." })}
              dataLabel="desk-library-product-search"
              className="h-8 text-xs"
            />
            <div className="flex items-center gap-1">
              {[
                { id: "all", label: t("deskFilterAll", { defaultValue: "All" }) },
                { id: "low", label: t("deskLowStockFilter", { defaultValue: "Low Stock" }) },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  data-label={`desk-stock-filter-${chip.id}`}
                  onClick={() => setStockFilter(chip.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    stockFilter === chip.id
                      ? "bg-md-secondary-container text-md-on-secondary-container"
                      : "bg-md-surface-container text-muted hover:text-foreground"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-hidden p-2.5">
            {error ? <FormErrorBanner message={error} /> : null}
            {isLoading && products.length === 0 ? (
              <TableSkeleton rows={4} columns={2} bare />
            ) : filteredProducts.length === 0 ? (
              <EmptyState
                title={t("deskNoBooksTitle", { defaultValue: "No books found" })}
                description={t("deskNoBooksDesc", {
                  defaultValue: "No library products match your filter.",
                })}
                className="py-8"
              />
            ) : (
              filteredProducts.map((p) => {
                const selected = selectedProduct?.id === p.id;
                const own = getOwnershipInfo(p, t);
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-label={`desk-library-product-${p.id}`}
                    onClick={() => setSelectedProductId(p.id)}
                    className={`w-full rounded-[18px] border p-3 text-start transition-colors ${
                      selected
                        ? "border-primary/40 bg-md-primary-container/45"
                        : "border-md-outline-variant bg-md-surface-low/50 hover:bg-md-surface-low"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-foreground">
                          {p.name || t("product")}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-muted">
                          {own.label}
                        </div>
                      </div>
                      <StatusBadge tone={getQuantityTone(p.qte)} className="font-mono-num shrink-0">
                        {p.qte ?? 0}
                      </StatusBadge>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="truncate">{p.level || "—"}</span>
                      <span className="font-mono-num font-medium text-foreground">
                        {formatCurrency(p.price ?? 0, "DZD")}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Center: Recent Orders & Author Royalty Payouts */}
        <section className="flex min-h-0 flex-col gap-3 overflow-hidden lg:col-span-6">
          {/* Top: Recent Orders */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/60 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <ShoppingBag className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <h3 className="truncate text-xs font-semibold text-foreground">
                  {t("deskRecentOrdersTitle", { defaultValue: "Recent Library Orders" })}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-0.5 rounded-full border border-md-outline-variant bg-md-surface-container p-0.5">
                  {["all", "pending", "paid"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      data-label={`desk-order-filter-${st}`}
                      onClick={() => setOrderFilter(st)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        orderFilter === st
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
                  id="desk-library-order-search"
                  value={orderSearch}
                  onChange={setOrderSearch}
                  placeholder={t("deskSearchClient", { defaultValue: "Search client..." })}
                  dataLabel="desk-library-order-search"
                  className="h-7 w-full sm:w-36 text-xs"
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
              <Table className="w-full min-w-[540px] table-fixed" data-label="desk-library-orders-table">
                <TableHead className="sticky top-0 z-10">
                  <TableRow tone="group">
                    <TableHeaderCell className="w-[34%] px-3 py-2">
                      {t("client")}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[24%] px-3 py-2">
                      {t("deskItemsDateCol", { defaultValue: "Items · Date" })}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[24%] px-3 py-2">
                      {t("total")} / {t("status")}
                    </TableHeaderCell>
                    <TableHeaderCell align="end" className="w-[18%] px-3 py-2">
                      {t("commonActions")}
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredOrders.length === 0 ? (
                    <TableEmptyRow colSpan={4}>
                      {t("deskNoOrdersFound", {
                        defaultValue: "No orders match this filter.",
                      })}
                    </TableEmptyRow>
                  ) : (
                    filteredOrders.map((order) => {
                      const isPending = order.status === "pending";
                      const isBusy = orderBusyId === order.id;
                      const itemCount = Array.isArray(order.products) ? order.products.length : 0;
                      return (
                        <TableRow
                          key={order.id}
                          tone={isPending ? "warning" : "default"}
                        >
                          <TableCell nowrap={false} className="px-3 py-2">
                            <div className="truncate text-xs font-medium text-foreground">
                              {formatClientName(order)}
                            </div>
                          </TableCell>
                          <TableCell nowrap={false} className="px-3 py-2">
                            <div className="font-mono-num truncate text-[11px] text-muted">
                              {itemCount} {t("products")} ·{" "}
                              {order.created_at
                                ? new Date(order.created_at).toLocaleDateString(dateLocale)
                                : "—"}
                            </div>
                          </TableCell>
                          <TableCell nowrap={false} className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="font-mono-num text-xs font-semibold text-foreground">
                                {formatCurrency(order.total ?? 0, "DZD")}
                              </span>
                              <StatusBadge
                                tone={
                                  order.status === "paid" || order.status === "completed"
                                    ? "success"
                                    : isPending
                                      ? "warning"
                                      : "danger"
                                }
                              >
                                {translateStatus(order.status || "pending")}
                              </StatusBadge>
                            </div>
                          </TableCell>
                          <TableCell align="end" className="px-3 py-2">
                            {isPending ? (
                              <ActionButton
                                type="button"
                                size="xs"
                                variant="success"
                                dataLabel={`desk-pay-order-${order.id}`}
                                loading={isBusy}
                                disabled={Boolean(orderBusyId)}
                                onClick={() => handlePayOrder(order)}
                              >
                                {t("deskPayOrderBtn", { defaultValue: "Pay Order" })}
                              </ActionButton>
                            ) : (
                              <StatusBadge tone="success">
                                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{translateStatus(order.status || "paid")}</span>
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

          {/* Bottom: Author Royalty Payouts */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/60 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <Banknote className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <h3 className="truncate text-xs font-semibold text-foreground">
                  {t("authorPayoutsTitle", { defaultValue: "Author Royalties & Payouts" })}
                </h3>
              </div>
              <ActionButton
                type="button"
                variant="outline"
                size="xs"
                dataLabel="desk-export-library-payouts"
                loading={isExporting}
                onClick={handleExportCsv}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("payoutExportExcelCsv", { defaultValue: "Export Excel / CSV" })}</span>
              </ActionButton>
            </div>

            <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
              <Table className="w-full min-w-[560px] table-fixed" data-label="desk-library-authors-table">
                <TableHead className="sticky top-0 z-10">
                  <TableRow tone="group">
                    <TableHeaderCell className="w-[32%] px-3 py-2">
                      {t("author", { defaultValue: "Author" })}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[18%] px-3 py-2">
                      {t("grossCollected")}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[18%] px-3 py-2">
                      {t("earnedTotal")}
                    </TableHeaderCell>
                    <TableHeaderCell className="w-[16%] px-3 py-2">
                      {t("unpaidBalance")}
                    </TableHeaderCell>
                    <TableHeaderCell align="end" className="w-[16%] px-3 py-2">
                      {t("commonActions")}
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {authors.length === 0 ? (
                    <TableEmptyRow colSpan={5}>
                      {t("deskNoAuthorRoyalties", {
                        defaultValue: "No author royalties accrued yet.",
                      })}
                    </TableEmptyRow>
                  ) : (
                    authors.map((row) => {
                      const unpaid = Number(row?.unpaid_balance ?? 0);
                      const isTeacher = row?.recipient_type === "teacher";
                      const canSettle = unpaid > 0 && Boolean(row?.unpaid_items?.length);
                      return (
                        <TableRow key={row.recipient_key || row.recipient_name}>
                          <TableCell nowrap={false} className="px-3 py-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {isTeacher ? (
                                <GraduationCap className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                              ) : (
                                <User className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                              )}
                              <span className="truncate text-xs font-medium text-foreground">
                                {row.recipient_name || "—"}
                              </span>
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
                                dataLabel={`desk-settle-author-${row.recipient_key}`}
                                onClick={() => openSettleDialog(row)}
                              >
                                {t("settleAuthorPayout", { defaultValue: "Settle Payout" })}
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

        {/* Right: Quick Inventory/Sales Summary & Selected Book Details */}
        <section className="flex min-h-0 flex-col gap-3 overflow-hidden lg:col-span-3">
          <div className="shrink-0 grid grid-cols-1 gap-2 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">
                {t("deskCatalogTitlesKpi", { defaultValue: "Catalog Titles" })}
              </span>
              <span className="font-mono-num font-semibold text-foreground">
                {summaryStats.totalBooks}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">
                {t("deskLowStockFilter", { defaultValue: "Low Stock" })}
              </span>
              <StatusBadge
                tone={summaryStats.lowStockCount > 0 ? "warning" : "success"}
                className="font-mono-num"
              >
                {summaryStats.lowStockCount}
              </StatusBadge>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">
                {t("deskPendingOrdersKpi", { defaultValue: "Pending Orders" })}
              </span>
              <span className="font-mono-num font-semibold text-foreground">
                {summaryStats.pendingCount} · {formatCurrency(summaryStats.pendingTotal, "DZD")}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">
                {t("deskUnpaidRoyaltiesKpi", { defaultValue: "Unpaid Royalties" })}
              </span>
              <span className="font-mono-num font-semibold text-primary">
                {formatCurrency(summaryStats.unpaidRoyalties, "DZD")}
              </span>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
            {selectedProduct ? (
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge tone={selectedOwnership?.tone || "neutral"}>
                      {selectedOwnership?.label}
                    </StatusBadge>
                    {selectedOwnership?.cutLabel ? (
                      <StatusBadge tone="info" className="font-mono-num">
                        {selectedOwnership.cutLabel}
                      </StatusBadge>
                    ) : null}
                  </div>
                  <h3 className="font-display flex items-start gap-2 text-base font-semibold text-foreground">
                    <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 break-words">{selectedProduct.name}</span>
                  </h3>
                  {selectedProduct.level ? (
                    <p className="text-xs text-muted">{selectedProduct.level}</p>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-[16px] border border-md-outline-variant bg-md-surface-low p-2.5">
                    <div className="text-[11px] text-muted">{t("price")}</div>
                    <div className="font-mono-num mt-0.5 text-sm font-semibold text-primary">
                      {formatCurrency(selectedProduct.price ?? 0, "DZD")}
                    </div>
                  </div>
                  <div className="rounded-[16px] border border-md-outline-variant bg-md-surface-low p-2.5">
                    <div className="text-[11px] text-muted">{t("quantity")}</div>
                    <div className="font-mono-num mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Package className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      <span>{selectedProduct.qte ?? 0}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  {selectedProduct.purchase_price != null ? (
                    <div className="flex items-center justify-between rounded-xl border border-md-outline-variant px-3 py-2">
                      <span className="text-muted">
                        {t("purchasePrice", { defaultValue: "Purchase Price" })}
                      </span>
                      <span className="font-mono-num font-medium text-foreground">
                        {formatCurrency(selectedProduct.purchase_price, "DZD")}
                      </span>
                    </div>
                  ) : null}
                  {selectedProduct.tags ? (
                    <div className="rounded-xl border border-md-outline-variant px-3 py-2">
                      <div className="text-[11px] text-muted">
                        {t("deskBookTagsLabel", { defaultValue: "Tags" })}
                      </div>
                      <div className="mt-0.5 text-foreground">{selectedProduct.tags}</div>
                    </div>
                  ) : null}
                  {selectedProduct.description ? (
                    <div className="rounded-xl border border-md-outline-variant bg-md-surface-low/40 px-3 py-2.5">
                      <div className="text-[11px] text-muted">
                        {t("deskBookDescriptionLabel", { defaultValue: "Description" })}
                      </div>
                      <p className="mt-1 leading-relaxed text-foreground">
                        {selectedProduct.description}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <EmptyState
                title={t("deskSelectBookTitle", { defaultValue: "Select a book" })}
                description={t("deskSelectBookDesc", {
                  defaultValue: "Choose an item from library inventory to inspect stock and author royalty details.",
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

export default DeskLibraryPortal;
