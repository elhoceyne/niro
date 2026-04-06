import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchPosts(params = {}) {
  const { data } = await axios.get(`${BASE}/posts`, { params, headers: authHeader() });
  return data;
}

export async function fetchPost(id) {
  const { data } = await axios.get(`${BASE}/posts/${id}`, { headers: authHeader() });
  return data;
}

export async function createPost(postData) {
  const { data } = await axios.post(`${BASE}/posts`, postData, {
    headers: { "Content-Type": "multipart/form-data", ...authHeader() },
  });
  return data;
}

export async function updatePost(id, postData) {
  const { data } = await axios.put(`${BASE}/posts/${id}`, postData, {
    headers: { "Content-Type": "multipart/form-data", ...authHeader() },
  });
  return data;
}

export async function deletePost(id) {
  await axios.delete(`${BASE}/posts/${id}`, { headers: authHeader() });
}
