import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchTeachers(params = {}) {
  const { data } = await axios.get(`${BASE}/teachers`, { params, headers: authHeader() });
  return data;
}

export async function fetchTeacherStudents() {
  const { data } = await axios.get(`${BASE}/user/students`, { headers: authHeader() });
  return data;
}
