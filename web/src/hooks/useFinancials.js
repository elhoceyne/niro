import { useActionState, useEffect, useOptimistic, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { toast } from "react-toastify";
import chroma from "chroma-js";
import * as financialsService from "@/services/financials.js";

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export function useTransactions(period, grouping) {
  const [transactions, setTransactions] = useState([]);
  const [domain, setDomain] = useState([]);

  useEffect(() => {
    financialsService.fetchTransactions({ period, grouping }).then((data) => {
      const values = data.map((t) => parseInt(t.total));
      if (values.length) {
        setDomain([Math.min(...values) - 100, Math.max(...values) + 100]);
      }
      setTransactions(data);
    });
  }, [period, grouping]);

  return { transactions, domain };
}

// ---------------------------------------------------------------------------
// Checkouts
// ---------------------------------------------------------------------------

export function useCheckouts(params) {
  const [checkouts, setCheckouts] = useState([]);

  useEffect(() => {
    financialsService.fetchCheckouts(params).then(setCheckouts);
  }, [params.sortBy, params.sortDirection, params.search, params.student_id]);

  return { checkouts, setCheckouts };
}

// ---------------------------------------------------------------------------
// Paid Sessions
// ---------------------------------------------------------------------------

export function usePaidSessions(params) {
  const [paidSessions, setPaidSessions] = useState([]);

  useEffect(() => {
    financialsService.fetchPaidSessions(params).then(setPaidSessions);
  }, [params.sortBy, params.sortDirection, params.search, params.student_id]);

  return { paidSessions, setPaidSessions };
}

// ---------------------------------------------------------------------------
// Inscription Fees
// ---------------------------------------------------------------------------

export function useInscriptionFees(params) {
  const [fees, setFees] = useState([]);

  useEffect(() => {
    financialsService.fetchInscriptionFees(params).then(setFees);
  }, [params.sortBy, params.sortDirection, params.search, params.student_id]);

  return { fees, setFees };
}

// ---------------------------------------------------------------------------
// Expenses (atom-backed for optimistic delete)
// ---------------------------------------------------------------------------

export const expensesAtom = atom([]);
const expensesRefreshAtom = atom(0);

export function useExpenses(params) {
  const setExpenses = useSetAtom(expensesAtom);
  const [refreshKey] = useAtom(expensesRefreshAtom);

  useEffect(() => {
    financialsService.fetchExpenses(params).then(setExpenses);
  }, [params.sortBy, params.sortDirection, params.search, params.student_id, refreshKey]);
}

export function useExpenseMutation(action, onSuccess) {
  const setRefreshKey = useSetAtom(expensesRefreshAtom);

  const [state, dispatch, isPending] = useActionState(
    async (_, expenseData) => {
      try {
        action === "add"
          ? await financialsService.createExpense(expenseData)
          : await financialsService.updateExpense(expenseData);
        toast.success(`Expense ${action}ed`, {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, theme: "light",
        });
        setRefreshKey((k) => k + 1);
        onSuccess?.();
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Failed to save expense" };
      }
    },
    { error: null },
  );

  return { state, dispatch, isPending };
}

export function useDeleteExpense() {
  const [expenses, setExpenses] = useAtom(expensesAtom);
  const [optimisticExpenses, removeOptimistically] = useOptimistic(
    expenses,
    (current, id) => current.filter((e) => e.id !== id),
  );

  const deleteExpense = async (id) => {
    removeOptimistically(id);
    await financialsService.deleteExpense(id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    toast.success("Expense deleted successfully", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
  };

  return { optimisticExpenses, deleteExpense };
}

// ---------------------------------------------------------------------------
// Financial stats (FinancialStats page)
// ---------------------------------------------------------------------------

export function useFinancialStats(period, grouping) {
  const [checkouts, setCheckouts] = useState([]);
  const [studentsCheckouts, setStudentsCheckouts] = useState([]);
  const [studentsFees, setStudentsFees] = useState([]);
  const [employee, setEmployee] = useState([]);
  const [employeesRegister, setEmployeesRegister] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [fees, setFees] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [domain, setDomain] = useState([]);

  useEffect(() => {
    financialsService.fetchTransactions({ period, grouping }).then((data) => {
      const values = data.map((t) => parseInt(t.total));
      if (values.length) setDomain([Math.min(...values) - 100, Math.max(...values) + 100]);
      setTransactions(data);
    });
  }, [period, grouping]);

  useEffect(() => {
    financialsService.fetchCheckoutStats().then((data) => {
      setCheckouts(
        data?.stats?.map((stat) => ({
          date: stat.date,
          total_price: parseInt(stat.total_price, 10),
          total_price_paid: parseInt(data?.paid?.find((p) => p.date === stat.date)?.total_price ?? 0),
          total_price_not_paid: parseInt(data?.not_paid?.find((p) => p.date === stat.date)?.total_price ?? 0),
        })),
      );
    });

    financialsService.fetchStudentStats().then((data) => {
      setStudentsCheckouts([
        { fill: "rgb(10, 145, 255)", name: "paid", value: parseInt(data?.paid_checkouts, 10) },
        { fill: "rgb(239, 92, 0)", name: "not_paid", value: parseInt(data?.not_paid_checkouts, 10) },
      ]);
      setStudentsFees([
        { fill: "rgb(10, 145, 255)", name: "paid", value: parseInt(data?.paid_fees, 10) },
        { fill: "rgb(239, 92, 0)", name: "not_paid", value: parseInt(data?.not_paid_fees, 10) },
      ]);
    });

    financialsService.fetchEmployeeRegister().then((data) => {
      const color = chroma.scale(["#0091ff", "#12003d"]);
      setEmployeesRegister(
        data?.map((emp) => ({
          name: emp.user.firstname,
          value: emp.total,
          fill: color(Math.random()).hex(),
        })),
      );
    });

    financialsService.fetchFeeStats().then((data) => {
      setFees(
        data?.total?.map((stat) => ({
          date: stat.date,
          total_price: parseInt(stat.total_price, 10),
          total_price_paid: parseInt(data?.paid?.find((p) => p.date === stat.date)?.total_price ?? 0),
          total_price_not_paid: parseInt(data?.not_paid?.find((p) => p.date === stat.date)?.total_price ?? 0),
        })),
      );
    });

    financialsService.fetchExpenseStats().then((data) => {
      setExpenses(data?.expenses?.map((s) => ({ date: s.date, total_price: parseInt(s.total_price, 10) })));
    });

    financialsService.fetchEmployeeStats().then((data) => {
      setEmployee(
        data?.employees?.map((emp) => ({
          name: emp.user.firstname,
          checkouts_paid: parseInt(emp.checkouts_paid, 10),
          expenses: parseInt(emp.expenses, 10),
          fees_paid: parseInt(emp.fees_paid, 10),
        })),
      );
    });
  }, []);

  return { transactions, domain, checkouts, studentsCheckouts, studentsFees, employee, employeesRegister, expenses, fees };
}

// ---------------------------------------------------------------------------
// Employee financials
// ---------------------------------------------------------------------------

export function useEmployeeFinancials(search) {
  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    financialsService.fetchEmployeeFinancials({ search }).then(setEmployees);
  }, [search]);

  return employees;
}
