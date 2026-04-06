import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchClients(params = {}) {
  const { data } = await axios.get(`${BASE}/clients`, { params, headers: authHeader() });
  return data;
}

export async function fetchClient(id) {
  const { data } = await axios.get(`${BASE}/clients/${id}`, { headers: authHeader() });
  return data;
}

export async function createClient(payload) {
  const { data } = await axios.post(`${BASE}/clients`, payload, { headers: authHeader() });
  return data;
}

export async function updateClient(id, payload) {
  const { data } = await axios.put(`${BASE}/clients/${id}`, payload, { headers: authHeader() });
  return data;
}

export async function deleteClient(id) {
  await axios.delete(`${BASE}/clients/${id}`, { headers: authHeader() });
}
