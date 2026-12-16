import api from "@/config/axios.js";
import { downloadApiCsv } from "@/utils/exportCsv.js";

export { fetchStudents as fetchStudentOptions } from "@/services/students.js";
export { fetchStatisticsOverview } from "@/services/stats.js";

export async function fetchTransactions(params = {}) {
  const { data } = await api.get("/transactions", { params, silent: true });
  return data;
}

export async function fetchLedgerTransactions(params = {}) {
  const { data } = await api.get("/ledger/transactions", { params, silent: true });
  return data;
}

export async function exportLedgerTransactionsCsv(params = {}, filename = "transactions-ledger.csv") {
  return downloadApiCsv(api, "/ledger/transactions/export", params, filename);
}

export async function fetchWallet(userId) {
  const { data } = await api.get(`/wallet/${userId}`);
  return data;
}

export async function depositToWallet(payload) {
  const { data } = await api.post("/wallet/deposit", payload);
  return data;
}

export async function updateWalletSettings(walletId, payload) {
  const { data } = await api.put(`/wallet/${walletId}/settings`, payload);
  return data;
}

export async function fetchCheckouts(params = {}) {
  const { data } = await api.get("/checkouts", { params, silent: true });
  return data;
}

export async function fetchPaidSessions(params = {}) {
  const { data } = await api.get("/statistics/paid_sessions", { params, silent: true });
  return data;
}

export async function fetchInscriptionFees(params = {}) {
  const { data } = await api.get("/inscription_fees", { params, silent: true });
  return data;
}

export async function fetchExpenses(params = {}) {
  const { data } = await api.get("/expenses", { params, silent: true });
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
