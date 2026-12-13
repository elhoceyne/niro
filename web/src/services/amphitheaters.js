import api from "@/config/axios.js";

export async function fetchAmphitheaters(params = {}) {
  const { data } = await api.get("/amphitheaters", { params });
  return data;
}

export async function createAmphitheater(payload) {
  const { data } = await api.post("/amphitheaters", payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function updateAmphitheater(id, payload) {
  const { data } = await api.put(`/amphitheaters/${id}`, payload);
  return data;
}

export async function deleteAmphitheater(id) {
  await api.delete(`/amphitheaters/${id}`);
}
