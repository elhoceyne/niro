import api from "@/config/axios.js";

export async function fetchClients(params = {}) {
  const { data } = await api.get("/clients", {
    params: { role: "client", ...params },
  });
  return data;
}

export async function fetchClient(id) {
  const { data } = await api.get(`/clients/${id}`);
  return data;
}

export async function createClient(payload) {
  const { data } = await api.post("/clients", payload);
  return data;
}

export async function updateClient(id, payload) {
  const { data } = await api.put(`/clients/${id}`, payload);
  return data;
}

export async function deleteClient(id) {
  await api.delete(`/clients/${id}`);
}
