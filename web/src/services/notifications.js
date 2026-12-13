import api from "@/config/axios.js";

export async function fetchNotifications(params = {}) {
  const { data } = await api.get("/notifications", { params });
  return data;
}

export async function fetchAllNotifications(params = {}) {
  const { data } = await api.get("/notifications/all", { params });
  return data;
}

export async function markNotificationSeen(id) {
  const { data } = await api.put(`/notifications/seen/${id}`);
  return data;
}

export async function markAllNotificationsSeen() {
  const { data } = await api.put("/notifications/seen/all");
  return data;
}

export async function deleteNotification(id) {
  const { data } = await api.delete(`/notifications/${id}`);
  return data;
}

export async function clearNotifications() {
  const { data } = await api.delete("/notifications/clear");
  return data;
}

export async function addWallet(payload) {
  const { data } = await api.post("/wallet/add", payload);
  return data;
}
