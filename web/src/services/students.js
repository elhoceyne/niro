import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchStudents(params = {}) {
  const { data } = await axios.get(`${BASE}/students`, { params, headers: authHeader() });
  return data;
}

export async function fetchUnenrolledGroups(studentId) {
  const { data } = await axios.get(`${BASE}/students/${studentId}/groups/unenrolled`, {
    headers: authHeader(),
  });
  return data;
}

export async function fetchStudentGroups(studentId) {
  const { data } = await axios.get(`${BASE}/students/${studentId}/groups`, {
    headers: authHeader(),
  });
  return data;
}

export async function registerInGroups(studentId, groups) {
  const { data } = await axios.post(
    `${BASE}/students/${studentId}/groups`,
    { groups },
    { headers: authHeader() }
  );
  return data;
}

export async function fetchUserGroups() {
  const { data } = await axios.get(`${BASE}/user/groups`, { headers: authHeader() });
  return data;
}

export async function fetchUserExams() {
  const { data } = await axios.get(`${BASE}/user/exams`, { headers: authHeader() });
  return data;
}

export async function fetchMyCheckouts() {
  const { data } = await axios.get(`${BASE}/user/checkouts`, { headers: authHeader() });
  return data;
}
