import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchDawarats(params = {}) {
  const { data } = await axios.get(`${BASE}/dawarat`, { params, headers: authHeader() });
  return data;
}

export async function fetchAllDawarats(params = {}) {
  const { data } = await axios.get(`${BASE}/dawarat/all`, { params, headers: authHeader() });
  return data;
}

export async function fetchDawarat(id, params = {}) {
  const { data } = await axios.get(`${BASE}/dawarat/${id}`, { params, headers: authHeader() });
  return data;
}

export async function fetchDawaratPublic(id) {
  const { data } = await axios.get(`${BASE}/groups/${id}/all-details`);
  return data;
}

export async function createDawarat(payload) {
  const { data } = await axios.post(`${BASE}/dawarat`, payload, {
    headers: { "Content-Type": "multipart/form-data", ...authHeader() },
  });
  return data;
}

export async function updateDawarat(id, payload) {
  const { data } = await axios.put(`${BASE}/dawarat/${id}`, payload, {
    headers: { "Content-Type": "multipart/form-data", ...authHeader() },
  });
  return data;
}

export async function deleteDawarat(id) {
  await axios.delete(`${BASE}/dawarat/${id}`, { headers: authHeader() });
}

export async function fetchDawaratSessions(dawaratId) {
  const { data } = await axios.get(`${BASE}/dawarat/${dawaratId}/sessions`, { headers: authHeader() });
  return data;
}

export async function reserveGuestTicket(payload) {
  await axios.post(`${BASE}/guest-ticket`, payload);
}

export async function payTicket(id) {
  await axios.post(`${BASE}/tickets/${id}/pay`, {}, { headers: authHeader() });
}

export async function cancelTicket(id) {
  await axios.delete(`${BASE}/tickets/${id}/cancel`, { headers: authHeader() });
}

export async function deleteTicket(id) {
  await axios.delete(`${BASE}/tickets/${id}`, { headers: authHeader() });
}
