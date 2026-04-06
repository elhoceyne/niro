import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchTickets(params = {}) {
  const { data } = await axios.get(`${BASE}/tickets`, { params, headers: authHeader() });
  return data;
}

export async function fetchWaitingTickets(params = {}) {
  const { data } = await axios.get(`${BASE}/tickets/waiting`, { params, headers: authHeader() });
  return data;
}

export async function createTicket(payload) {
  const { data } = await axios.post(`${BASE}/tickets`, payload, { headers: authHeader() });
  return data;
}

export async function updateTicket(id, payload) {
  const { data } = await axios.put(`${BASE}/tickets/${id}`, payload, { headers: authHeader() });
  return data;
}

export async function deleteTicket(id) {
  await axios.delete(`${BASE}/tickets/${id}`, { headers: authHeader() });
}

export async function payTicket(id) {
  await axios.post(`${BASE}/tickets/${id}/pay`, {}, { headers: authHeader() });
}

export async function cancelTicket(id) {
  await axios.delete(`${BASE}/tickets/${id}/cancel`, { headers: authHeader() });
}
