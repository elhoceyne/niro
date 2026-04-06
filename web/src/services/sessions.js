import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchSessions(params = {}) {
  const { data } = await axios.get(`${BASE}/sessions`, {
    params,
    headers: authHeader(),
  });
  return data;
}

export async function createSession(groupId, sessionData) {
  const { data } = await axios.post(`${BASE}/groups/${groupId}/sessions`, sessionData, {
    headers: authHeader(),
  });
  return data;
}

export async function updateSession(id, params) {
  const { data } = await axios.put(`${BASE}/sessions/${id}`, null, {
    params,
    headers: authHeader(),
  });
  return data;
}

export async function deleteSession(id) {
  await axios.delete(`${BASE}/sessions/${id}`, {
    headers: authHeader(),
  });
}

export async function createException(id, data) {
  const { data: res } = await axios.post(`${BASE}/sessions/${id}/exception`, data, {
    headers: authHeader(),
  });
  return res;
}

export async function fetchPresenceSheets(params) {
  const { data } = await axios.get(`${BASE}/attendance/presence/sheets`, {
    params,
    headers: authHeader(),
  });
  return data;
}

export async function markPresence(presenceId, studentId) {
  const { data } = await axios.post(
    `${BASE}/attendance/mark/presence`,
    { presence: presenceId, student: studentId },
    { headers: authHeader() },
  );
  return data;
}

export async function removePresence(presenceId, studentId) {
  const { data } = await axios.post(
    `${BASE}/attendance/remove/presence`,
    { presence: presenceId, student: studentId },
    { headers: authHeader() },
  );
  return data;
}

export async function cancelSession(presenceId) {
  const { data } = await axios.delete(`${BASE}/attendance/sessions/${presenceId}/cancel`, {
    headers: authHeader(),
  });
  return data;
}

export async function createPresenceSheet(sheetData) {
  const { data } = await axios.post(`${BASE}/attendance/presence`, sheetData, {
    headers: authHeader(),
  });
  return data;
}
