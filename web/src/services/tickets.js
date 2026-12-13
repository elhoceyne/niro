import api from "@/config/axios.js";

export async function fetchTickets(params = {}) {
  const { data } = await api.get("/tickets", { params });
  return data;
}

export async function fetchWaitingTickets(params = {}) {
  const { data } = await api.get("/tickets/waiting", { params });
  return data;
}

export async function createTicket(payload) {
  const { data } = await api.post("/tickets", payload);
  return data;
}

export async function updateTicket(id, payload) {
  const { data } = await api.put(`/tickets/${id}`, payload);
  return data;
}

export async function deleteTicket(id) {
  await api.delete(`/tickets/${id}`);
}

export async function payTicket(id) {
  await api.post(`/tickets/${id}/pay`, {});
}

export async function cancelTicket(id) {
  await api.delete(`/tickets/${id}/cancel`);
}
