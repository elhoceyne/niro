import api from "@/config/axios.js";

export async function fetchSessions(params = {}) {
  const { data } = await api.get("/sessions", { params });
  return data;
}

export async function createSession(groupId, sessionData) {
  const { data } = await api.post(`/groups/${groupId}/sessions`, sessionData);
  return data;
}

export async function updateSession(id, params = {}) {
  const { data } = await api.put(`/sessions/${id}`, null, { params });
  return data;
}

export async function deleteSession(id) {
  await api.delete(`/sessions/${id}`);
}

export async function createException(id, payload) {
  const { data } = await api.post(`/sessions/${id}/exception`, payload);
  return data;
}

export async function fetchPresenceSheets(params = {}) {
  const { data } = await api.get("/attendance/presence/sheets", { params });
  return data;
}

export async function markPresence(presenceId, studentId, extra = {}) {
  const { data } = await api.post("/attendance/mark/presence", {
    presence: presenceId,
    student: studentId,
    ...extra,
  });
  return data;
}

export async function removePresence(presenceId, studentId) {
  const { data } = await api.post("/attendance/remove/presence", {
    presence: presenceId,
    student: studentId,
  });
  return data;
}

export async function cancelSession(presenceId) {
  const { data } = await api.delete(`/attendance/sessions/${presenceId}/cancel`);
  return data;
}

export async function createPresenceSheet(sheetData) {
  const { data } = await api.post("/attendance/presence", sheetData);
  return data;
}

// Dawarat-specific session & presence endpoints
export async function fetchAllDawaratSessions() {
  const { data } = await api.get("/dawarat/sessions");
  return data;
}

export async function createDawaratSession(dawaratId, sessionData) {
  const { data } = await api.post(`/dawarat/${dawaratId}/sessions`, sessionData);
  return data;
}

export async function fetchDawaratPresenceSheets(params = {}) {
  const { data } = await api.get("/dawarat/attendance/presence/sheets", { params });
  return data;
}

export async function createDawaratPresence(sheetData) {
  const { data } = await api.post("/dawarat/attendance/presence", sheetData);
  return data;
}

export async function markDawaratPresence(presenceId, studentId) {
  const { data } = await api.post("/dawarat/attendance/mark/presence", {
    presence: presenceId,
    student: studentId,
  });
  return data;
}

export async function removeDawaratPresence(presenceId, studentId) {
  const { data } = await api.post("/dawarat/attendance/remove/presence", {
    presence: presenceId,
    student: studentId,
  });
  return data;
}

export async function cancelDawaratSession(presenceId) {
  await api.delete(`/dawarat/attendance/sessions/${presenceId}/cancel`);
}
