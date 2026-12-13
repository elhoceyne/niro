import api from "@/config/axios.js";

export { fetchTeachers as fetchTeacherOptions } from "@/services/teachers.js";

export async function fetchGroups(params = {}) {
  const { data } = await api.get("/groups", { params });
  return data;
}

export async function fetchGroup(id, params = {}) {
  const { data } = await api.get(`/groups/${id}`, { params });
  return data;
}

export async function createGroup(groupData) {
  const { data } = await api.post("/groups", groupData);
  return data;
}

export async function updateGroup(id, groupData) {
  const { data } = await api.put(`/groups/${id}`, groupData);
  return data;
}

export async function deleteGroup(id) {
  await api.delete(`/groups/${id}`);
}

export async function fetchGroupSessions(groupId) {
  const { data } = await api.get(`/groups/${groupId}/sessions`);
  return data;
}

export async function fetchUnenrolledStudents(groupId) {
  const { data } = await api.get(`/groups/${groupId}/students/unenrolled`);
  return data;
}

export async function addGroupStudents(groupId, studentIds) {
  const { data } = await api.post(`/groups/${groupId}/students`, {
    students: studentIds,
  });
  return data;
}

export async function removeGroupStudent(groupId, studentId) {
  await api.delete(`/groups/${groupId}/students/${studentId}`);
}

export async function fetchAllGroups(params = {}) {
  const { data } = await api.get("/groups/all", { params });
  return data;
}
