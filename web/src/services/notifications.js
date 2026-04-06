import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchNotifications(params = {}) {
  const { data } = await axios.get(`${BASE}/notifications`, { params, headers: authHeader() });
  return data;
}

export async function addWallet(data) {
  await axios.post(`${BASE}/wallet/add`, data, { headers: authHeader() });
}
