import api from "@/config/axios.js";

export async function fetchParents(params = {}) {
  const { data } = await api.get("/parents", { params });
  return data;
}

export async function fetchParent(id, params = {}) {
  const { data } = await api.get(`/parents/${id}`, { params });
  return data;
}
