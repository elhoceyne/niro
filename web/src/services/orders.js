import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchOrders(params = {}) {
  const { data } = await axios.get(`${BASE}/orders`, { params, headers: authHeader() });
  return data;
}

export async function fetchOrder(id) {
  const { data } = await axios.get(`${BASE}/orders/${id}`, { headers: authHeader() });
  return data;
}

export async function fetchMyOrders() {
  const { data } = await axios.get(`${BASE}/clients/orders`, { headers: authHeader() });
  return data;
}

export async function createOrder(clientId, payload) {
  const { data } = await axios.post(`${BASE}/orders/clients/${clientId}`, payload, {
    headers: authHeader(),
  });
  return data;
}

export async function updateOrder(id, payload) {
  const { data } = await axios.put(`${BASE}/orders/${id}`, payload, {
    headers: authHeader(),
  });
  return data;
}

export async function deleteOrder(id) {
  await axios.delete(`${BASE}/orders/${id}`, { headers: authHeader() });
}

export async function payOrder(id, payload) {
  const { data } = await axios.post(`${BASE}/orders/${id}/pay`, payload, {
    headers: authHeader(),
  });
  return data;
}

export async function fetchOrderReceipt(id) {
  const { data } = await axios.get(`${BASE}/orders/${id}/receipt`, { headers: authHeader() });
  return data;
}

export async function createGuestOrder(payload) {
  const { data } = await axios.post(`${BASE}/guest-order`, payload);
  return data;
}
