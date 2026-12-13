import api from "@/config/axios.js";

export async function fetchOrders(params = {}) {
  const { data } = await api.get("/orders", { params });
  return data;
}

export async function fetchOrder(id) {
  const { data } = await api.get(`/orders/${id}`);
  return data;
}

export async function fetchMyOrders() {
  const { data } = await api.get("/clients/orders");
  return data;
}

export async function createOrder(clientId, payload) {
  const { data } = await api.post(`/orders/clients/${clientId}`, payload);
  return data;
}

export async function updateOrder(id, payload) {
  const { data } = await api.put(`/orders/${id}`, payload);
  return data;
}

export async function deleteOrder(id) {
  await api.delete(`/orders/${id}`);
}

export async function payOrder(id, payload) {
  const { data } = await api.post(`/orders/${id}/pay`, payload);
  return data;
}

export async function fetchOrderReceipt(id) {
  const { data } = await api.get(`/orders/${id}/receipt`);
  return data;
}

export async function createGuestOrder(payload) {
  const { data } = await api.post("/guest-order", payload);
  return data;
}
