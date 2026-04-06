import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchParents(params = {}) {
  const { data } = await axios.get(`${BASE}/parents`, { params, headers: authHeader() });
  return data;
}
