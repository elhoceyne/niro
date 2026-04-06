import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchAmphitheaters(params = {}) {
  const { data } = await axios.get(`${BASE}/amphitheaters`, { params, headers: authHeader() });
  return data;
}

export async function createAmphitheater(data) {
  const { data: res } = await axios.post(`${BASE}/amphitheaters`, data, {
    headers: { "Content-Type": "multipart/form-data", ...authHeader() },
  });
  return res;
}

export async function updateAmphitheater(id, data) {
  const { data: res } = await axios.put(`${BASE}/amphitheaters/${id}`, data, {
    headers: authHeader(),
  });
  return res;
}

export async function deleteAmphitheater(id) {
  await axios.delete(`${BASE}/amphitheaters/${id}`, { headers: authHeader() });
}
