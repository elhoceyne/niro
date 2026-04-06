import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchProducts(params = {}) {
  const { data } = await axios.get(`${BASE}/products`, { params });
  return data;
}

export async function fetchProduct(id) {
  const { data } = await axios.get(`${BASE}/products/${id}`);
  return data;
}

export async function createProduct(payload) {
  const { data } = await axios.post(`${BASE}/products`, payload, {
    headers: { "Content-Type": "multipart/form-data", ...authHeader() },
  });
  return data;
}

export async function updateProduct(id, payload) {
  const { data } = await axios.post(`${BASE}/products/${id}`, payload, {
    headers: { "Content-Type": "multipart/form-data", ...authHeader() },
  });
  return data;
}

export async function deleteProduct(id) {
  await axios.delete(`${BASE}/products/${id}`, { headers: authHeader() });
}

export async function fetchFileBlob(url) {
  const res = await axios.get(`${BASE}/files?url=${url}`, { responseType: "blob" });
  return res.data;
}
