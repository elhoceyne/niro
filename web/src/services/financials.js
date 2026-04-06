import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchTransactions(params = {}) {
  const { data } = await axios.get(`${BASE}/transactions`, { params, headers: authHeader() });
  return data;
}

export async function fetchCheckouts(params = {}) {
  const { data } = await axios.get(`${BASE}/checkouts`, { params, headers: authHeader() });
  return data;
}

export async function fetchPaidSessions(params = {}) {
  const { data } = await axios.get(`${BASE}/statistics/paid_sessions`, { params, headers: authHeader() });
  return data;
}

export async function fetchInscriptionFees(params = {}) {
  const { data } = await axios.get(`${BASE}/inscription_fees`, { params, headers: authHeader() });
  return data;
}

export async function fetchExpenses(params = {}) {
  const { data } = await axios.get(`${BASE}/expenses`, { params, headers: authHeader() });
  return data;
}

export async function createExpense(expenseData) {
  const { data } = await axios.post(`${BASE}/expenses`, expenseData, { headers: authHeader() });
  return data;
}

export async function updateExpense(expenseData) {
  const { data } = await axios.put(`${BASE}/expenses`, expenseData, { headers: authHeader() });
  return data;
}

export async function deleteExpense(id) {
  await axios.delete(`${BASE}/expenses/${id}`, { headers: authHeader() });
}

// ---------------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------------

export async function fetchCheckoutStats() {
  const { data } = await axios.get(`${BASE}/statistics/checkouts`, { headers: authHeader() });
  return data;
}

export async function fetchStudentStats() {
  const { data } = await axios.get(`${BASE}/statistics/students`, { headers: authHeader() });
  return data;
}

export async function fetchEmployeeRegister() {
  const { data } = await axios.get(`${BASE}/statistics/employees/register`, { headers: authHeader() });
  return data;
}

export async function fetchFeeStats() {
  const { data } = await axios.get(`${BASE}/statistics/inscription_fees`, { headers: authHeader() });
  return data;
}

export async function fetchExpenseStats() {
  const { data } = await axios.get(`${BASE}/statistics/expenses`, { headers: authHeader() });
  return data;
}

export async function fetchEmployeeStats() {
  const { data } = await axios.get(`${BASE}/statistics/employees`, { headers: authHeader() });
  return data;
}

export async function fetchEmployeeFinancials(params = {}) {
  const { data } = await axios.get(`${BASE}/statistics/employees/financials`, {
    params,
    headers: authHeader(),
  });
  return data;
}

export async function fetchStudentOptions(params = {}) {
  const { data } = await axios.get(`${BASE}/students`, { params, headers: authHeader() });
  return data;
}
