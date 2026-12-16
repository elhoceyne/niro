import api from "@/config/axios.js";

export async function fetchDawarats(params = {}) {
  const { data } = await api.get("/dawarat", { params });
  return data;
}

export async function fetchAllDawarats(params = {}) {
  const { data } = await api.get("/dawarat/all", { params });
  return data;
}

export async function fetchDawarat(id, params = {}) {
  const { data } = await api.get(`/dawarat/${id}`, { params });
  return data;
}

export async function fetchDawaratPublic(id, config = { silent404: true, silent: true }) {
  const { data } = await api.get(`/groups/${id}/all-details`, config);
  return data;
}

export async function fetchDawaratSeating(id, config = { silent404: true, silent: true }) {
  const { data } = await api.get(`/dawarat/${id}/seating`, config);
  return data?.data ?? data;
}

export async function createDawarat(payload) {
  const { data } = await api.post("/dawarat", payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function updateDawarat(id, payload) {
  const { data } = await api.post(`/dawarat/${id}`, payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function deleteDawarat(id) {
  await api.delete(`/dawarat/${id}`);
}

export async function fetchDawaratSessions(dawaratId) {
  const { data } = await api.get(`/dawarat/${dawaratId}/sessions`);
  return data;
}

export async function reserveGuestTicket(payload) {
  const { data } = await api.post("/guest-ticket", payload);
  return data;
}

export { payTicket, cancelTicket, deleteTicket } from "@/services/tickets.js";
