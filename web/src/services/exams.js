import api from "@/config/axios.js";

export async function fetchExams(params = {}) {
  const { data } = await api.get("/exams", { params });
  return data;
}

export async function fetchExam(id, params = {}) {
  const { data } = await api.get(`/exams/${id}`, { params });
  return data;
}

export async function fetchStudentExams(studentId, params = {}) {
  const { data } = await api.get(`/exams/student/${studentId}`, { params });
  return data;
}

export async function createExam(examData) {
  const { data } = await api.post("/exams", examData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function openExam(id) {
  const { data } = await api.put(`/exams/${id}/open`);
  return data;
}

export async function closeExam(id) {
  const { data } = await api.delete(`/exams/${id}/close`);
  return data;
}

export async function deleteExam(id) {
  await api.delete(`/exams/${id}`);
}

export async function submitAnswers(examId, payload) {
  const { data } = await api.post(`/exams/${examId}/student-answers`, payload);
  return data;
}
