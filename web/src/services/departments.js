import api from "@/config/axios.js";

export async function fetchDepartments(schoolId) {
  const { data } = await api.get(`/schools/${schoolId}/departments`);
  return data;
}

export async function createDepartment(schoolId, payload) {
  const { data } = await api.post(`/schools/${schoolId}/departments`, payload);
  return data;
}

export async function updateDepartment(schoolId, departmentId, payload) {
  const { data } = await api.put(
    `/schools/${schoolId}/departments/${departmentId}`,
    payload
  );
  return data;
}

export async function deleteDepartment(schoolId, departmentId) {
  const { data } = await api.delete(
    `/schools/${schoolId}/departments/${departmentId}`
  );
  return data;
}

export async function reorderDepartments(schoolId, order) {
  const body = Array.isArray(order) ? { order } : order;
  const { data } = await api.post(`/schools/${schoolId}/departments/reorder`, body);
  return data;
}

export async function fetchPublicDepartment(schoolSlug, departmentSlug) {
  const { data } = await api.get(
    `/public/schools/${encodeURIComponent(schoolSlug)}/departments/${encodeURIComponent(departmentSlug)}`
  );
  return data;
}
