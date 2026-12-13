import api from "@/config/axios.js";

export { fetchStudents as fetchStudentOptions } from "@/services/students.js";
export { fetchStatisticsOverview } from "@/services/stats.js";

export async function fetchTransactions(params = {}) {
  const { data } = await api.get("/transactions", { params });
  return data;
}

export async function fetchCheckouts(params = {}) {
  const { data } = await api.get("/checkouts", { params });
  return data;
}

export async function fetchPaidSessions(params = {}) {
  const { data } = await api.get("/statistics/paid_sessions", { params });
  return data;
}

export async function fetchInscriptionFees(params = {}) {
  const { data } = await api.get("/inscription_fees", { params });
  return data;
}

export async function fetchExpenses(params = {}) {
  const { data } = await api.get("/expenses", { params });
  return data;
}

export async function createExpense(expenseData) {
  const { data } = await api.post("/expenses", expenseData);
  return data;
}

export async function updateExpense(idOrData, maybeData) {
  const hasIdArg = typeof idOrData !== "object" || idOrData === null;
  const id = hasIdArg ? idOrData : idOrData?.id;
  const payload = hasIdArg ? maybeData : idOrData;
  const url = id ? `/expenses/${id}` : "/expenses";
  const { data } = await api.put(url, payload);
  return data;
}

export async function deleteExpense(id) {
  await api.delete(`/expenses/${id}`);
}

// ---------------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------------

export async function fetchCheckoutStats() {
  const { data } = await api.get("/statistics/checkouts");
  return data;
}

export async function fetchStudentStats() {
  const { data } = await api.get("/statistics/students");
  return data;
}

export async function fetchEmployeeRegister() {
  const { data } = await api.get("/statistics/employees/register");
  return data;
}

export async function fetchFeeStats() {
  const { data } = await api.get("/statistics/inscription_fees");
  return data;
}

export async function fetchExpenseStats() {
  const { data } = await api.get("/statistics/expenses");
  return data;
}

export async function fetchEmployeeStats() {
  const { data } = await api.get("/statistics/employees");
  return data;
}

export async function fetchEmployeeFinancials(params = {}) {
  const { data } = await api.get("/statistics/employees/financials", { params });
  return data;
}
