import api from "@/config/axios.js";

export async function fetchProducts(params = {}, config = {}) {
  const { data } = await api.get("/products", { silent: true, ...config, params });
  return data;
}

export async function fetchProduct(id, config = {}) {
  const { data } = await api.get(`/products/${id}`, { silent: true, ...config });
  return data;
}

export async function createProduct(payload) {
  const { data } = await api.post("/products", payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function updateProduct(id, payload) {
  const { data } = await api.post(`/products/${id}`, payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function deleteProduct(id) {
  await api.delete(`/products/${id}`);
}

export { fetchFileBlob } from "@/services/files.js";
