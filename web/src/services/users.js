import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchUsers(params = {}) {
  const { data } = await axios.get(`${BASE}/users`, { params, headers: authHeader() });
  return data;
}

export async function fetchUser(id) {
  const { data } = await axios.get(`${BASE}/users/${id}`, { headers: authHeader() });
  return data;
}

export async function createUser(userData) {
  const { data } = await axios.post(`${BASE}/users`, userData, { headers: authHeader() });
  return data;
}

export async function updateUser(id, userData) {
  const { data } = await axios.put(`${BASE}/users/${id}`, userData, { headers: authHeader() });
  return data;
}

export async function deleteUser(id) {
  const { data } = await axios.delete(`${BASE}/users/${id}`, { headers: authHeader() });
  return data;
}

export async function updateProfile(params = {}) {
  const { data } = await axios.put(`${BASE}/profile`, null, { params, headers: authHeader() });
  return data;
}

export async function changePhoto(photo) {
  const { data } = await axios.post(
    `${BASE}/picture/change`,
    { profile_picture: photo },
    { headers: { "Content-Type": "multipart/form-data", ...authHeader() } }
  );
  return data;
}

export async function fetchUserTransactions(userId, params = {}) {
  const { data } = await axios.get(`${BASE}/transactions/${userId}`, { params, headers: authHeader() });
  return data;
}

export async function fetchStudentCheckouts(studentId, params = {}) {
  const { data } = await axios.get(`${BASE}/students/${studentId}/checkouts`, { params, headers: authHeader() });
  return data;
}

export async function payCheckouts(checkoutsData) {
  const { data } = await axios.post(`${BASE}/checkouts/pay`, checkoutsData, { headers: authHeader() });
  return data;
}

export async function payBySession(studentId, groupsData) {
  const { data } = await axios.post(`${BASE}/checkouts/pay_by_sessions/${studentId}`, groupsData, { headers: authHeader() });
  return data;
}

export async function payInscriptionFee(feeData) {
  const { data } = await axios.post(`${BASE}/inscription_fees/pay`, feeData, { headers: authHeader() });
  return data;
}

export async function fetchTeacher(teacherId, params = {}) {
  const { data } = await axios.get(`${BASE}/teachers/${teacherId}`, { params, headers: authHeader() });
  return data;
}

export async function fetchUserReceipts() {
  const { data } = await axios.get(`${BASE}/user/receipts`, { headers: authHeader() });
  return data;
}
