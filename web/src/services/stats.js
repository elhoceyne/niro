import api from "@/config/axios.js";

export async function fetchDashboardStats() {
  const { data } = await api.get("/statistics/dashboard");
  return data;
}

export async function fetchStatisticsOverview(params = {}) {
  const { data } = await api.get("/statistics/overview", { params });
  return data;
}
