import api from "@/config/axios.js";

// Niro Platform ERP (Super-Admin & Niro Team)
export async function fetchNiroPlans() {
  const { data } = await api.get("/saas/platform/plans");
  return data?.data ?? [];
}

export async function createNiroPlan(payload) {
  const { data } = await api.post("/saas/platform/plans", payload);
  return data?.plan ?? data;
}

export async function updateNiroPlan(id, payload) {
  const { data } = await api.put(`/saas/platform/plans/${id}`, payload);
  return data?.plan ?? data;
}

export async function deleteNiroPlan(id) {
  const { data } = await api.delete(`/saas/platform/plans/${id}`);
  return data;
}

export async function fetchNiroClients() {
  const { data } = await api.get("/saas/platform/clients");
  return data;
}

export async function fetchNiroEmployees() {
  const { data } = await api.get("/saas/platform/employees");
  return data?.data ?? [];
}

export async function createNiroEmployee(payload) {
  const { data } = await api.post("/saas/platform/employees", payload);
  return data?.employee ?? data;
}

export async function syncNiroEmployeeAssignments(userId, payload) {
  const { data } = await api.put(`/saas/platform/employees/${userId}/assignments`, payload);
  return data;
}

export async function fetchNiroExpenses() {
  const { data } = await api.get("/saas/platform/expenses");
  return data?.data ?? [];
}

export async function createNiroExpense(payload) {
  const { data } = await api.post("/saas/platform/expenses", payload);
  return data?.expense ?? data;
}

export async function payNiroExpense(id, payload = {}) {
  const { data } = await api.post(`/saas/platform/expenses/${id}/pay`, payload);
  return data?.expense ?? data;
}

export async function updateNiroExpense(id, payload) {
  const { data } = await api.put(`/saas/platform/expenses/${id}`, payload);
  return data?.expense ?? data;
}

export async function deleteNiroExpense(id) {
  const { data } = await api.delete(`/saas/platform/expenses/${id}`);
  return data;
}

export async function fetchNiroFinancials() {
  const { data } = await api.get("/saas/platform/financials");
  return data;
}

export async function adjustNiroPlatformWallet(payload) {
  const { data } = await api.post("/saas/platform/wallet/adjust", payload);
  return data;
}

// Cross-School Privacy-Isolated Portals
export async function fetchParentPortal() {
  const { data } = await api.get("/parent/portal");
  return data;
}

export async function depositParentChildWallet(payload) {
  const { data } = await api.post("/parent/wallet/deposit", payload);
  return data;
}

export async function depositGlobalParentWallet(payload) {
  const { data } = await api.post("/parent/wallet/deposit", payload);
  return data;
}

export async function allocateParentWalletToSchool(payload) {
  const { data } = await api.post("/parent/wallet/allocate", payload);
  return data;
}

export async function payParentChildCheckouts(payload) {
  const { data } = await api.post("/parent/checkouts/pay", payload);
  return data;
}

export async function fetchMyCrossSchoolPortal() {
  const { data } = await api.get("/me/portal");
  return data;
}
