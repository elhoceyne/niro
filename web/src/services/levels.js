import api from "@/config/axios.js";

export async function fetchProgram() {
  const { data } = await api.get("/program");
  return data;
}

export async function fetchLevels(params = {}) {
  const { data } = await api.get("/levels", { params });
  return data;
}

export async function createLevel(levelData) {
  const { data } = await api.post("/levels", levelData);
  return data;
}

export async function updateLevel(id, levelData) {
  const { data } = await api.put(`/levels/${id}`, levelData);
  return data;
}

export async function deleteLevel(id) {
  await api.delete(`/levels/${id}`);
}
