import api from "@/config/axios.js";

export async function fetchTeachers(params = {}) {
  const { data } = await api.get("/teachers", { params });
  return data;
}

export async function fetchTeacher(id, params = {}) {
  const { data } = await api.get(`/teachers/${id}`, { params });
  return data;
}

export async function fetchTeacherStudents() {
  const { data } = await api.get("/user/students");
  return data;
}
