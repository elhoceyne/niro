import api from "@/config/axios.js";

export async function fetchPublicSchools(params = {}) {
  const { data } = await api.get("/public/schools", { params, silent: true });
  return data;
}

export async function fetchPublicSchool(slug) {
  const { data } = await api.get(`/public/schools/${encodeURIComponent(slug)}`, {
    silent: true,
  });
  return data;
}

export async function fetchPublicSchoolCatalog(slug, config = {}) {
  const { data } = await api.get(`/public/schools/${encodeURIComponent(slug)}/catalog`, {
    silent: true,
    silent404: true,
    ...config,
  });
  return data;
}

export async function registerPublicSchool(payload) {
  const { data } = await api.post("/public/schools/register", payload, { silent: true });
  return data;
}

export async function validateSchool(id, payload) {
  const { data } = await api.post(`/schools/${id}/validate`, payload);
  return data;
}

export async function fetchSchools(params = {}) {
  const { data } = await api.get("/schools", { params });
  return data;
}

export async function fetchSchool(id) {
  const { data } = await api.get(`/schools/${id}`);
  return data;
}

export async function createSchool(payload) {
  const { data } = await api.post("/schools", payload);
  return data;
}

export async function updateSchool(id, payload) {
  const { data } = await api.put(`/schools/${id}`, payload);
  return data;
}

export async function deleteSchool(id) {
  const { data } = await api.delete(`/schools/${id}`);
  return data;
}

export async function switchSchool(id, departmentId = null) {
  const { data } = await api.post(`/schools/${id}/switch`, {
    department_id: departmentId ?? null,
  });
  return data;
}

export async function fetchSchoolMembers(id) {
  const { data } = await api.get(`/schools/${id}/members`);
  return data;
}

export async function addSchoolMember(id, payload) {
  const { data } = await api.post(`/schools/${id}/members`, payload);
  return data;
}

export async function removeSchoolMember(id, userId) {
  const { data } = await api.delete(`/schools/${id}/members/${userId}`);
  return data;
}
