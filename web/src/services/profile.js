import api from "@/config/axios.js";

export async function fetchProfile(params = { include: "full" }) {
  const { data } = await api.get("/profile", { params, silent: true });
  return data;
}

export async function clearActivities() {
  const { data } = await api.delete("/activities/clear");
  return data;
}

export async function revokeSession(id) {
  const { data } = await api.delete(`/activities/revoke/${id}`);
  return data;
}

export async function fetchMyTransactions(params = {}) {
  const { data } = await api.get("/transactions", { params });
  return data;
}

export async function fetchNotifications() {
  const { data } = await api.get("/notifications/all");
  return data;
}

export async function markAllSeen() {
  const { data } = await api.put("/notifications/seen/all");
  return data;
}

export async function clearNotifications() {
  const { data } = await api.delete("/notifications/clear");
  return data;
}

export async function markSeen(id) {
  const { data } = await api.put(`/notifications/seen/${id}`);
  return data;
}

export async function deleteNotification(id) {
  const { data } = await api.delete(`/notifications/${id}`);
  return data;
}

export async function changePassword(payload) {
  const { data } = await api.post("/password/change", payload);
  return data;
}
