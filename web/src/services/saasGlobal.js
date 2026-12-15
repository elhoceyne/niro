import api from "@/config/axios.js";
import { downloadApiCsv } from "@/utils/exportCsv.js";

export async function fetchGlobalSaasOverview(params = {}) {
  const { data } = await api.get("/saas/global-overview", { params });
  return data;
}

export async function recordSaasSubscription(payload) {
  const { data } = await api.post("/saas/subscriptions/record", payload);
  return data;
}

export async function exportGlobalSaasCsv(params = {}) {
  await downloadApiCsv(
    api,
    "/saas/global-overview/export",
    params,
    "niro-global-schools-overview.csv"
  );
}

export async function fetchSchoolStaff(schoolId, params = {}) {
  const { data } = await api.get(`/schools/${schoolId}/staff`, { params });
  return data;
}

export async function syncSchoolStaffPermissions(schoolId, userId, payload) {
  const { data } = await api.put(`/schools/${schoolId}/staff/${userId}/permissions`, payload);
  return data;
}
