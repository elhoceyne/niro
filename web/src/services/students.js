import api from "@/config/axios.js";

export async function fetchStudents(params = {}) {
  const { data } = await api.get("/students", { params });
  return data;
}

export async function fetchStudent(id, params = {}) {
  const { data } = await api.get(`/students/${id}`, { params });
  return data;
}

export async function fetchStudentCheckouts(studentId, params = {}) {
  const { data } = await api.get(`/students/${studentId}/checkouts`, { params });
  return data;
}

export async function fetchUnenrolledGroups(studentId) {
  const { data } = await api.get(`/students/${studentId}/groups/unenrolled`, { silent: true });
  return data;
}

export async function fetchStudentGroups(studentId) {
  const { data } = await api.get(`/students/${studentId}/groups`);
  return data;
}

export async function registerInGroups(studentId, groups) {
  const { data } = await api.post(`/students/${studentId}/groups`, { groups });
  return data;
}

export async function fetchUserGroups() {
  const { data } = await api.get("/user/groups");
  return data;
}

export async function fetchUserExams() {
  const { data } = await api.get("/user/exams");
  return data;
}

export async function fetchMyCheckouts() {
  const { data } = await api.get("/user/checkouts");
  return data;
}
