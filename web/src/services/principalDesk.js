import api from "@/config/axios.js";

export async function fetchPrincipalDeskOverview(params = {}) {
  const { data } = await api.get("/principal-desk/overview", { params });
  return data;
}

export async function fetchDeskStudentSummary(studentId) {
  const { data } = await api.get(`/principal-desk/students/${studentId}/summary`);
  return data;
}

export async function notifyDeskTeacher(teacherId, payload) {
  const { data } = await api.post(`/principal-desk/teachers/${teacherId}/notify`, payload);
  return data;
}

export async function stopStudentGroupSubscription(studentId, groupId) {
  const { data } = await api.delete(`/students/${studentId}/groups/${groupId}`);
  return data;
}
