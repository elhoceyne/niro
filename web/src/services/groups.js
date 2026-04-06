import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchGroups(params) {
  const { data } = await axios.get(`${BASE}/groups`, {
    params,
    headers: authHeader(),
  });
  return data;
}

export async function fetchGroup(id) {
  const { data } = await axios.get(`${BASE}/groups/${id}`, {
    headers: authHeader(),
  });
  return data;
}

export async function createGroup(groupData) {
  const { data } = await axios.post(`${BASE}/groups`, groupData, {
    headers: authHeader(),
  });
  return data;
}

export async function updateGroup(id, groupData) {
  const { data } = await axios.put(`${BASE}/groups/${id}`, groupData, {
    headers: authHeader(),
  });
  return data;
}

export async function deleteGroup(id) {
  await axios.delete(`${BASE}/groups/${id}`, {
    headers: authHeader(),
  });
}

export async function fetchGroupSessions(groupId) {
  const { data } = await axios.get(`${BASE}/groups/${groupId}/sessions`, {
    headers: authHeader(),
  });
  return data;
}

export async function fetchUnenrolledStudents(groupId) {
  const { data } = await axios.get(`${BASE}/groups/${groupId}/students/unenrolled`, {
    headers: authHeader(),
  });
  return data;
}

export async function addGroupStudents(groupId, studentIds) {
  const { data } = await axios.post(
    `${BASE}/groups/${groupId}/students`,
    { students: studentIds },
    { headers: authHeader() },
  );
  return data;
}

export async function removeGroupStudent(groupId, studentId) {
  await axios.delete(`${BASE}/groups/${groupId}/students/${studentId}`, {
    headers: authHeader(),
  });
}

export async function fetchTeacherOptions(params) {
  const { data } = await axios.get(`${BASE}/teachers`, {
    params,
    headers: authHeader(),
  });
  return data;
}

export async function fetchAllGroups(params) {
  const { data } = await axios.get(`${BASE}/groups/all`, {
    params,
    headers: authHeader(),
  });
  return data;
}
