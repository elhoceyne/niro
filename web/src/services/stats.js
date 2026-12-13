import api from "@/config/axios.js";

export async function fetchDashboardStats(config = {}) {
  const { data } = await api.get("/statistics/dashboard", { silent: true, ...config });
  return data;
}

export async function fetchStatisticsOverview(params = {}, config = {}) {
  const { data } = await api.get("/statistics/overview", { silent: true, ...config, params });
  return data;
}
