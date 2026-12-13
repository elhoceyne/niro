import api from "@/config/axios.js";

export async function fetchUsers(params = {}) {
  const { data } = await api.get("/users", { params });
  return data;
}

export async function fetchUser(id, params = {}) {
  const { data } = await api.get(`/users/${id}`, { params });
  return data;
}

export async function createUser(userData) {
  const { data } = await api.post("/users", userData);
  return data;
}

export async function updateUser(id, userData) {
  const { data } = await api.put(`/users/${id}`, userData);
  return data;
}

export async function deleteUser(id) {
  const { data } = await api.delete(`/users/${id}`);
  return data;
}

export async function updateProfile(params = {}, id = null) {
  const url = id ? `/profile/${id}` : "/profile";
  const { data } = await api.put(url, params);
  return data;
}

export async function changePhoto(photo, id = null) {
  const formData = photo instanceof FormData ? photo : new FormData();
  if (!(photo instanceof FormData) && photo) {
    formData.append("profile_picture", photo);
  }
  const url = id ? `/picture/change/${id}` : "/picture/change";
  const { data } = await api.post(url, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function fetchUserTransactions(userId, params = {}) {
  const { data } = await api.get(`/transactions/${userId}`, { params });
  return data;
}

export async function fetchStudentCheckouts(studentId, params = {}) {
  const { data } = await api.get(`/students/${studentId}/checkouts`, { params });
  return data;
}

export async function payCheckouts(checkoutsData) {
  const { data } = await api.post("/checkouts/pay", checkoutsData);
  return data;
}

export async function payBySession(studentId, groupsData) {
  const { data } = await api.post(`/checkouts/pay_by_sessions/${studentId}`, groupsData);
  return data;
}

export async function payInscriptionFee(feeData) {
  const { data } = await api.post("/inscription_fees/pay", feeData);
  return data;
}

export async function fetchTeacher(teacherId, params = {}) {
  const { data } = await api.get(`/teachers/${teacherId}`, { params });
  return data;
}

export async function fetchUserReceipts() {
  const { data } = await api.get("/user/receipts");
  return data;
}
