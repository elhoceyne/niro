import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import chroma from "chroma-js";
import moment from "moment";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import * as financialsService from "@/services/financials.js";
import { fetchStatisticsOverview } from "@/services/stats.js";

function computeTransactionDomain(list) {
  const values = (list ?? [])
    .map((t) => parseInt(t.total, 10))
    .filter((n) => !Number.isNaN(n));
  return values.length ? [Math.min(...values) - 100, Math.max(...values) + 100] : [];
}

function useFinancialList(fetcher, deps) {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const reload = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    fetcher()
      .then((data) => {
        if (!active) return;
        setItems(Array.isArray(data) ? data : (data?.data ?? []));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, refreshKey]);

  return { items, setItems, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export function useTransactions(period, grouping) {
  const [transactions, setTransactions] = useState([]);
  const [domain, setDomain] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const reload = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    financialsService
      .fetchTransactions({ period, grouping })
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : (data?.data ?? []);
        setDomain(computeTransactionDomain(list));
        setTransactions(list);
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
  }, [period, grouping, refreshKey]);

  return { transactions, domain, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Checkouts
// ---------------------------------------------------------------------------

export function useCheckouts(params = {}) {
  const {
    items: checkouts,
    setItems: setCheckouts,
    isLoading,
    error,
    reload,
  } = useFinancialList(
    () => financialsService.fetchCheckouts(params),
    [
      params.sortBy,
      params.sortDirection,
      params.search,
      params.group_id,
      params.student_id,
      params.start_date,
      params.end_date,
      params.type,
    ],
  );

  return { checkouts, setCheckouts, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Paid Sessions
// ---------------------------------------------------------------------------

export function usePaidSessions(params = {}) {
  const {
    items: paidSessions,
    setItems: setPaidSessions,
    isLoading,
    error,
    reload,
  } = useFinancialList(
    () => financialsService.fetchPaidSessions(params),
    [
      params.sortBy,
      params.sortDirection,
      params.search,
      params.group_id,
      params.student_id,
      params.start_date,
      params.end_date,
      params.type,
    ],
  );

  return { paidSessions, setPaidSessions, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Inscription Fees
// ---------------------------------------------------------------------------

export function useInscriptionFees(params = {}) {
  const {
    items: fees,
    setItems: setFees,
    isLoading,
    error,
    reload,
  } = useFinancialList(
    () => financialsService.fetchInscriptionFees(params),
    [
      params.sortBy,
      params.sortDirection,
      params.search,
      params.group_id,
      params.student_id,
      params.start_date,
      params.end_date,
      params.type,
    ],
  );

  return { fees, setFees, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Expenses (atom-backed for optimistic delete)
// ---------------------------------------------------------------------------

export const expensesAtom = atom([]);
const expensesRefreshAtom = atom(0);

export function useExpenses(params = {}) {
  const [expenses, setExpenses] = useAtom(expensesAtom);
  const [refreshKey, setRefreshKey] = useAtom(expensesRefreshAtom);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(() => setRefreshKey((k) => k + 1), [setRefreshKey]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    financialsService
      .fetchExpenses(params)
      .then((data) => {
        if (!active) return;
        setExpenses(Array.isArray(data) ? data : (data?.data ?? []));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.sortBy, params.sortDirection, params.search, params.department_id, refreshKey, setExpenses]);

  return { expenses, isLoading, error, reload };
}

export function useExpenseMutation(action, onSuccess) {
  const setRefreshKey = useSetAtom(expensesRefreshAtom);
  const inFlightRef = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const [state, setState] = useState({ error: null, fieldErrors: {} });

  const dispatch = useCallback(
    async (expenseData) => {
      if (inFlightRef.current) {
        return { error: null, fieldErrors: {}, blocked: true };
      }

      inFlightRef.current = true;
      setIsPending(true);
      setState({ error: null, fieldErrors: {} });

      try {
        const result =
          action === "add"
            ? await financialsService.createExpense(expenseData)
            : await financialsService.updateExpense(expenseData);
        notifySuccess(`Expense ${action === "add" ? "added" : "updated"} successfully`);
        setRefreshKey((k) => k + 1);
        await onSuccess?.(result);
        return { error: null, fieldErrors: {}, data: result };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        setState({ error: message, fieldErrors });
        notifyError(message);
        return { error: message, fieldErrors };
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [action, onSuccess, setRefreshKey],
  );

  return {
    state,
    dispatch,
    isPending,
    error: state.error,
    fieldErrors: state.fieldErrors,
  };
}

export function useDeleteExpense() {
  const [expenses, setExpenses] = useAtom(expensesAtom);
  const setRefreshKey = useSetAtom(expensesRefreshAtom);
  const deletingIdRef = useRef(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const optimisticExpenses = useMemo(
    () => (deletingId == null ? expenses : expenses.filter((e) => e.id !== deletingId)),
    [expenses, deletingId],
  );

  const deleteExpense = useCallback(
    async (id) => {
      if (id == null || deletingIdRef.current !== null) {
        return { success: false, blocked: true };
      }

      const confirmed = await confirmAction({
        title: "Delete expense?",
        text: "This action cannot be undone.",
        confirmText: "Delete",
      });
      if (!confirmed) {
        return { success: false, cancelled: true };
      }

      deletingIdRef.current = id;
      setDeletingId(id);
      setError(null);

      try {
        await financialsService.deleteExpense(id);
        setExpenses((prev) => prev.filter((e) => e.id !== id));
        setRefreshKey((k) => k + 1);
        notifySuccess("Expense deleted successfully");
        return { success: true };
      } catch (err) {
        const { message } = extractApiErrors(err);
        setError(message);
        notifyError(message);
        return { success: false, error: message };
      } finally {
        deletingIdRef.current = null;
        setDeletingId(null);
      }
    },
    [setExpenses, setRefreshKey],
  );

  return {
    optimisticExpenses,
    deleteExpense,
    deletingId,
    isDeleting: deletingId !== null,
    error,
  };
}

// ---------------------------------------------------------------------------
// Financial stats (FinancialStats page)
// ---------------------------------------------------------------------------

function buildStatsOverviewParams(period, grouping) {
  const params = {};
  if (period && period !== "all") {
    params.period = period;
    const now = new Date();
    const start = new Date(now.getTime());
    if (period === "1h") start.setHours(start.getHours() - 1);
    else if (period === "day") start.setDate(start.getDate() - 1);
    else if (period === "week") start.setDate(start.getDate() - 7);
    else if (period === "10days") start.setDate(start.getDate() - 10);
    else if (period === "month") start.setMonth(start.getMonth() - 1);
    params.starts_at = start.toISOString();
    params.ends_at = now.toISOString();
    if (period === "day" || period === "month") {
      params.type = period;
    }
  }
  if (grouping && grouping !== "all") {
    params.grouping = grouping;
  }
  return params;
}

export function useFinancialStats(period, grouping) {
  const [dashboard, setDashboard] = useState(null);
  const [checkouts, setCheckouts] = useState([]);
  const [studentsCheckouts, setStudentsCheckouts] = useState([]);
  const [studentsFees, setStudentsFees] = useState([]);
  const [employee, setEmployee] = useState([]);
  const [employeesRegister, setEmployeesRegister] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [fees, setFees] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [domain, setDomain] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const reload = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    fetchStatisticsOverview(buildStatsOverviewParams(period, grouping))
      .then((data) => {
        if (!active) return;

        setDashboard(data?.dashboard ?? null);

        const txList = (Array.isArray(data?.transactions) ? data.transactions : []).map((tx) => {
          const parsedDate = tx?.created_at ? moment(tx.created_at) : null;
          const fallbackDate = parsedDate?.isValid() ? parsedDate.format("YYYY-MM-DD HH:mm") : "";
          const formattedDate = tx?.date ?? fallbackDate;
          const labelName = tx?.name ?? (formattedDate || tx?.type || "—");
          return {
            ...tx,
            date: formattedDate,
            name: labelName,
            total: Number(tx?.total ?? 0),
          };
        });
        setDomain(computeTransactionDomain(txList));
        setTransactions(txList);

        const checkoutStats = data?.checkouts;
        setCheckouts(
          (checkoutStats?.stats ?? []).map((stat) => {
            const statDate = stat.date ?? stat.pay_date;
            return {
              date: statDate,
              total_price: parseInt(stat.total_price ?? 0, 10),
              total_price_paid: parseInt(
                checkoutStats?.paid?.find((p) => (p.date ?? p.pay_date) === statDate)?.total_price ?? 0,
                10,
              ),
              total_price_not_paid: parseInt(
                checkoutStats?.not_paid?.find((p) => (p.date ?? p.pay_date) === statDate)?.total_price ?? 0,
                10,
              ),
            };
          }),
        );

        const studentStats = data?.students ?? {};
        setStudentsCheckouts([
          { fill: "rgb(10, 145, 255)", name: "paid", value: parseInt(studentStats.paid_checkouts ?? 0, 10) || 0 },
          { fill: "rgb(239, 92, 0)", name: "Not Paid", value: parseInt(studentStats.not_paid_checkouts ?? 0, 10) || 0 },
        ]);
        setStudentsFees([
          { fill: "rgb(10, 145, 255)", name: "paid", value: parseInt(studentStats.paid_fees ?? 0, 10) || 0 },
          { fill: "rgb(239, 92, 0)", name: "Not Paid", value: parseInt(studentStats.not_paid_fees ?? 0, 10) || 0 },
        ]);

        const color = chroma.scale(["#0091ff", "#12003d"]);
        const registers = data?.employee_registers ?? [];
        setEmployeesRegister(
          registers.map((emp, idx) => ({
            name: emp.user?.firstname ?? "",
            value: emp.total,
            fill: color(registers.length > 1 ? idx / (registers.length - 1) : 0.5).hex(),
          })),
        );

        const feeStats = data?.inscription_fees;
        setFees(
          (feeStats?.total ?? []).map((stat) => ({
            date: stat.date,
            total_price: parseInt(stat.total_price ?? 0, 10),
            total_price_paid: parseInt(
              feeStats?.paid?.find((p) => p.date === stat.date)?.total_price ?? 0,
              10,
            ),
            total_price_not_paid: parseInt(
              feeStats?.not_paid?.find((p) => p.date === stat.date)?.total_price ?? 0,
              10,
            ),
          })),
        );

        setExpenses(
          (data?.expenses?.expenses ?? []).map((s) => ({
            date: s.date,
            total_price: parseInt(s.total_price ?? 0, 10),
          })),
        );

        setEmployee(
          (data?.employees?.employees ?? []).map((emp) => ({
            name: emp.user?.firstname ?? "",
            checkouts_paid: parseInt(emp.checkouts_paid ?? 0, 10),
            expenses: parseInt(emp.expenses ?? 0, 10),
            fees_paid: parseInt(emp.fees_paid ?? 0, 10),
          })),
        );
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
  }, [period, grouping, refreshKey]);

  return {
    transactions,
    domain,
    checkouts,
    studentsCheckouts,
    studentsFees,
    employee,
    employeesRegister,
    expenses,
    fees,
    dashboard,
    isLoading,
    error,
    reload,
  };
}

// ---------------------------------------------------------------------------
// Employee financials
// ---------------------------------------------------------------------------

export function useEmployeeFinancials(search) {
  const {
    items: employees,
    isLoading,
    error,
    reload,
  } = useFinancialList(
    () => financialsService.fetchEmployeeFinancials(search ? { search } : {}),
    [search],
  );

  return { employees, isLoading, error, reload };
}
