import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import moment from "moment";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Globe,
  Hash,
  RefreshCw,
  RotateCcw,
  School as SchoolIcon,
  Wallet,
} from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import {
  KpiCard,
  SectionHeader,
  SegmentedTabs,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import {
  exportLedgerTransactionsCsv,
  fetchLedgerTransactions,
} from "@/services/financials.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

const LEDGER_TYPES = [
  "all",
  "wallet_deposit",
  "wallet_withdraw",
  "wallet_auto_checkout",
  "group_checkout",
  "checkout_waiver",
  "session_payment",
  "inscription_fee",
  "teacher_payout",
  "dawarat_payout",
  "author_payout",
  "course_teacher_payout",
  "payout_reversal",
  "expense",
  "expense_reversal",
  "library_order",
  "dawarat_ticket",
  "course_enrollment",
  "saas_subscription",
];

const PAYMENT_METHODS = [
  "all",
  "cash",
  "bank_transfer",
  "card",
  "ccp",
  "baridimob",
  "wallet",
];

const SELECT_CLS =
  "h-9 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3.5 text-xs font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const DATE_INPUT_CLS =
  "font-mono-num h-9 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3.5 text-xs text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export function Transactions() {
  const { t } = useTranslation();
  const authUser = useAtomValue(userAtom);
  const schools = useAtomValue(schoolsAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);

  const isSuperAdmin = authUser?.role === "admin";

  const [scope, setScope] = useState("school");
  const [direction, setDirection] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [departmentId, setDepartmentId] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("occurred_at");
  const [sortDirection, setSortDirection] = useState("desc");

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    total_in: 0,
    total_out: 0,
    net_balance: 0,
    count: 0,
  });
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const departments = useMemo(() => {
    const activeSchool = (schools ?? []).find(
      (s) => String(s.id) === String(activeSchoolId)
    );
    return activeSchool?.departments ?? [];
  }, [schools, activeSchoolId]);

  const isGlobalScope = isSuperAdmin && scope === "global";

  const prevSchoolIdRef = useRef(activeSchoolId);
  useEffect(() => {
    if (prevSchoolIdRef.current !== activeSchoolId) {
      prevSchoolIdRef.current = activeSchoolId;
      setDepartmentId("all");
      setPage(1);
    }
  }, [activeSchoolId]);

  const queryParams = useMemo(() => {
    const params = {
      page,
      perPage: 20,
      sortBy,
      sortDirection,
    };
    if (isGlobalScope) params.scope = "global";
    if (direction !== "all") params.direction = direction;
    if (typeFilter !== "all") params.type = typeFilter;
    if (paymentMethod !== "all") params.payment_method = paymentMethod;
    if (!isGlobalScope && departmentId !== "all") params.department_id = departmentId;
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
    if (search.trim()) params.search = search.trim();
    return params;
  }, [
    page,
    sortBy,
    sortDirection,
    isGlobalScope,
    direction,
    typeFilter,
    paymentMethod,
    departmentId,
    dateFrom,
    dateTo,
    search,
  ]);

  const reload = useCallback(() => {
    setRefreshTick((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError("");

    fetchLedgerTransactions(queryParams)
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : (res?.data ?? []);
        setRows(list);
        setSummary(
          res?.summary ?? {
            total_in: 0,
            total_out: 0,
            net_balance: 0,
            count: list.length,
          }
        );
        setTotalPages(res?.last_page ?? res?.meta?.last_page ?? 1);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrors(err).message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [queryParams, activeSchoolId, refreshTick]);

  const handleSort = (col) => {
    setPage(1);
    if (sortBy === col) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDirection("desc");
    }
  };

  const handleClearFilters = () => {
    setDirection("all");
    setTypeFilter("all");
    setPaymentMethod("all");
    setDepartmentId("all");
    setDateFrom("");
    setDateTo("");
    setSearch("");
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    direction !== "all" ||
      typeFilter !== "all" ||
      paymentMethod !== "all" ||
      (!isGlobalScope && departmentId !== "all") ||
      dateFrom ||
      dateTo ||
      search.trim()
  );

  const handleExportCsv = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const exportParams = { ...queryParams };
      delete exportParams.page;
      delete exportParams.perPage;
      await exportLedgerTransactionsCsv(
        exportParams,
        `transactions-ledger-${moment().format("YYYY-MM-DD")}.csv`
      );
      notifySuccess(t("ledgerExportSuccess"));
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setIsExporting(false);
    }
  };

  const directionItems = useMemo(
    () => [
      { id: "all", label: t("all"), dataLabel: "ledger-dir-all" },
      {
        id: "in",
        label: t("ledgerDirectionIn"),
        icon: ArrowDownLeft,
        dataLabel: "ledger-dir-in",
      },
      {
        id: "out",
        label: t("ledgerDirectionOut"),
        icon: ArrowUpRight,
        dataLabel: "ledger-dir-out",
      },
    ],
    [t]
  );

  const scopeItems = useMemo(
    () => [
      {
        id: "school",
        label: t("ledgerScopeSchool"),
        icon: SchoolIcon,
        dataLabel: "ledger-scope-school",
      },
      {
        id: "global",
        label: t("ledgerScopeGlobal"),
        icon: Globe,
        dataLabel: "ledger-scope-global",
      },
    ],
    [t]
  );

  const columns = useMemo(
    () => [
      {
        key: "occurred_at",
        header: t("dateLabel"),
        sortable: true,
        mono: true,
        render: (tx) => {
          const ts = tx.occurred_at || tx.created_at;
          if (!ts) return "—";
          const parsed = moment(ts);
          return parsed.isValid() ? parsed.format("YYYY-MM-DD HH:mm") : String(ts);
        },
      },
      {
        key: "direction",
        header: t("ledgerDirectionLabel"),
        sortable: true,
        render: (tx) => {
          const isOut = tx.direction === "out" || Number(tx.amount) < 0;
          return (
            <StatusBadge tone={isOut ? "danger" : "success"}>
              {isOut ? (
                <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <ArrowDownLeft className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isOut ? t("ledgerDirectionOut") : t("ledgerDirectionIn")}
              </span>
            </StatusBadge>
          );
        },
      },
      {
        key: "type",
        header: t("typeLabel"),
        sortable: true,
        render: (tx) => {
          const rawType = tx.type || "general";
          return (
            <StatusBadge tone="neutral">
              {t(`ledgerType_${rawType}`, {
                defaultValue: String(rawType).replace(/_/g, " "),
              })}
            </StatusBadge>
          );
        },
      },
      {
        key: "amount",
        header: t("amount"),
        sortable: true,
        mono: true,
        align: "end",
        render: (tx) => {
          const isOut = tx.direction === "out" || Number(tx.amount) < 0;
          const absVal = Math.abs(Number(tx.amount ?? 0));
          return (
            <span
              className={`font-semibold ${
                isOut
                  ? "text-red-700 dark:text-red-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {isOut ? "−" : "+"}
              {formatCurrency(absVal, "DZD")}
            </span>
          );
        },
      },
      {
        key: "payment_method",
        header: t("ledgerPaymentMethod"),
        sortable: true,
        render: (tx) => {
          const method = tx.payment_method || "cash";
          return (
            <span className="text-xs font-medium text-foreground">
              {t(`paymentMethod_${method}`, {
                defaultValue: String(method).replace(/_/g, " "),
              })}
            </span>
          );
        },
      },
      {
        key: "user",
        header: t("ledgerColUser"),
        render: (tx) => {
          const name = [tx.user?.firstname, tx.user?.lastname]
            .filter(Boolean)
            .join(" ");
          return name || tx.user?.email || "—";
        },
      },
      {
        key: "actor",
        header: t("ledgerColActor"),
        cellClassName: "text-muted",
        render: (tx) => {
          const name = [tx.actor?.firstname, tx.actor?.lastname]
            .filter(Boolean)
            .join(" ");
          return name || tx.actor?.email || "—";
        },
      },
      {
        key: "department",
        header: t("department"),
        cellClassName: "text-muted",
        render: (tx) => tx.department?.name || "—",
      },
      {
        key: "notes",
        header: t("ledgerColNotes"),
        nowrap: false,
        cellClassName: "max-w-[260px] text-xs text-muted",
        render: (tx) => {
          if (tx.notes) return tx.notes;
          if (tx.reference_type) {
            return `${tx.reference_type}${tx.reference_id ? ` #${String(tx.reference_id).slice(0, 8)}` : ""}`;
          }
          return "—";
        },
      },
    ],
    [t]
  );

  return (
    <SafeBoundary title={t("unableToLoadTransactions")} onReset={reload}>
      <div className="flex w-full flex-col gap-5">
        <SectionHeader
          title={t("ledgerTransactionsTitle")}
          subtitle={t("ledgerTransactionsSubtitle")}
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              {isSuperAdmin ? (
                <SegmentedTabs
                  items={scopeItems}
                  activeId={scope}
                  onChange={(nextScope) => {
                    setScope(nextScope);
                    if (nextScope === "global") {
                      setDepartmentId("all");
                    }
                    setPage(1);
                  }}
                />
              ) : null}
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                dataLabel="ledger-refresh"
                loading={isLoading}
                loadingText={t("refreshing")}
                onClick={reload}
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("refresh")}</span>
              </ActionButton>
              <ActionButton
                type="button"
                variant="primary"
                size="sm"
                dataLabel="ledger-export-csv"
                loading={isExporting}
                loadingText={t("ledgerExportingCsv")}
                onClick={handleExportCsv}
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("ledgerExportCsv")}</span>
              </ActionButton>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label={t("ledgerTotalIn")}
            value={formatCurrency(summary.total_in ?? 0, "DZD")}
            detailTone="success"
            icon={ArrowDownLeft}
          />
          <KpiCard
            label={t("ledgerTotalOut")}
            value={formatCurrency(summary.total_out ?? 0, "DZD")}
            detailTone="danger"
            icon={ArrowUpRight}
          />
          <KpiCard
            label={t("ledgerNetBalance")}
            value={formatCurrency(summary.net_balance ?? 0, "DZD")}
            detailTone={(summary.net_balance ?? 0) >= 0 ? "primary" : "danger"}
            icon={Wallet}
          />
          <KpiCard
            label={t("ledgerEntriesCount")}
            value={Number(summary.count ?? 0).toLocaleString("en-US")}
            detailTone="neutral"
            icon={Hash}
          />
        </div>

        <DataTable
          dataLabel="transactions-ledger-table"
          columns={columns}
          data={rows}
          rowKey={(tx, idx) => tx.id ?? idx}
          loading={isLoading}
          skeletonRows={8}
          error={error}
          onRetry={reload}
          retryLabel={t("retry")}
          sortBy={sortBy}
          sortDirection={sortDirection}
          onSort={handleSort}
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder={t("ledgerSearchPlaceholder")}
          searchId="ledger-transactions-search"
          emptyTitle={t("ledgerEmptyTitle")}
          emptyDescription={t("ledgerEmptyDesc")}
          pagination={{
            currentPage: page,
            totalPages,
            onPageChange: setPage,
          }}
          toolbar={
            <div className="flex flex-wrap items-center gap-2.5">
              <SegmentedTabs
                items={directionItems}
                activeId={direction}
                onChange={(val) => {
                  setDirection(val);
                  setPage(1);
                }}
              />

              <select
                aria-label={t("typeLabel")}
                data-label="ledger-type-filter"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className={SELECT_CLS}
              >
                {LEDGER_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp === "all"
                      ? t("ledgerTypeAll")
                      : t(`ledgerType_${tp}`, {
                          defaultValue: tp.replace(/_/g, " "),
                        })}
                  </option>
                ))}
              </select>

              <select
                aria-label={t("ledgerPaymentMethod")}
                data-label="ledger-method-filter"
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value);
                  setPage(1);
                }}
                className={SELECT_CLS}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm === "all"
                      ? t("ledgerAllMethods")
                      : t(`paymentMethod_${pm}`, {
                          defaultValue: pm.replace(/_/g, " "),
                        })}
                  </option>
                ))}
              </select>

              {departments.length > 0 && !isGlobalScope ? (
                <select
                  aria-label={t("department")}
                  data-label="ledger-department-filter"
                  value={departmentId}
                  onChange={(e) => {
                    setDepartmentId(e.target.value);
                    setPage(1);
                  }}
                  className={SELECT_CLS}
                >
                  <option value="all">{t("allDepartments")}</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              ) : null}

              <input
                type="date"
                aria-label={t("ledgerDateFrom")}
                data-label="ledger-date-from"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className={DATE_INPUT_CLS}
              />

              <input
                type="date"
                aria-label={t("ledgerDateTo")}
                data-label="ledger-date-to"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className={DATE_INPUT_CLS}
              />

              {hasActiveFilters ? (
                <ActionButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  dataLabel="ledger-clear-filters"
                  onClick={handleClearFilters}
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("clearFilters")}</span>
                </ActionButton>
              ) : null}
            </div>
          }
        />
      </div>
    </SafeBoundary>
  );
}
