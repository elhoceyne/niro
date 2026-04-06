import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchProfile() {
  const { data } = await axios.get(`${BASE}/profile`, { headers: authHeader() });
  return data;
}

export async function clearActivities() {
  await axios.delete(`${BASE}/activities/clear`, { headers: authHeader() });
}

export async function revokeSession(id) {
  await axios.delete(`${BASE}/activities/revoke/${id}`, { headers: authHeader() });
}

export async function fetchMyTransactions(params = {}) {
  const { data } = await axios.get(`${BASE}/transactions`, { params, headers: authHeader() });
  return data;
}

export async function fetchNotifications() {
  const { data } = await axios.get(`${BASE}/notifications/all`, { headers: authHeader() });
  return data;
}

export async function markAllSeen() {
  await axios.put(`${BASE}/notifications/seen/all`, null, { headers: authHeader() });
}

export async function clearNotifications() {
  await axios.delete(`${BASE}/notifications/clear`, { headers: authHeader() });
}

export async function markSeen(id) {
  await axios.put(`${BASE}/notifications/seen/${id}`, null, { headers: authHeader() });
}

export async function changePassword(data) {
  const { data: res } = await axios.post(`${BASE}/password/change`, data, { headers: authHeader() });
  return res;
}
