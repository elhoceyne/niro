import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchDashboardStats() {
  const { data } = await axios.get(`${BASE}/statistics/dashboard`, { headers: authHeader() });
  return data;
}
