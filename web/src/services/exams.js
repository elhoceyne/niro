import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function fetchExams() {
  const { data } = await axios.get(`${BASE}/exams`, {
    headers: authHeader(),
  });
  return data;
}

export async function fetchExam(id) {
  const { data } = await axios.get(`${BASE}/exams/${id}`, {
    headers: authHeader(),
  });
  return data;
}

export async function fetchStudentExams(studentId) {
  const { data } = await axios.get(`${BASE}/exams/student/${studentId}`, {
    headers: authHeader(),
  });
  return data;
}

export async function createExam(examData) {
  const { data } = await axios.post(`${BASE}/exams`, examData, {
    headers: { ...authHeader(), "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function openExam(id) {
  const { data } = await axios.put(`${BASE}/exams/${id}/open`, null, {
    headers: authHeader(),
  });
  return data;
}

export async function closeExam(id) {
  const { data } = await axios.delete(`${BASE}/exams/${id}/close`, {
    headers: authHeader(),
  });
  return data;
}

export async function deleteExam(id) {
  await axios.delete(`${BASE}/exams/${id}`, {
    headers: authHeader(),
  });
}

export async function submitAnswers(examId, data) {
  const { data: res } = await axios.post(`${BASE}/exams/${examId}/student-answers`, data, {
    headers: authHeader(),
  });
  return res;
}
