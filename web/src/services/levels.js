import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchProgram() {
  const { data } = await axios.get(`${BASE}/program`, { headers: authHeader() });
  return data;
}

export async function fetchLevels(params) {
  const { data } = await axios.get(`${BASE}/levels`, { params });
  return data;
}

export async function createLevel(levelData) {
  const { data } = await axios.post(`${BASE}/levels`, levelData, {
    headers: authHeader(),
  });
  return data;
}

export async function updateLevel(id, levelData) {
  const { data } = await axios.put(`${BASE}/levels/${id}`, levelData, {
    headers: authHeader(),
  });
  return data;
}

export async function deleteLevel(id) {
  await axios.delete(`${BASE}/levels/${id}`, {
    headers: authHeader(),
  });
}
