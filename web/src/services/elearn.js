import api from "@/config/axios.js";
import { getStoredSchoolId } from "@/config/tenantAtoms.js";
import { getFileUrl } from "@/services/files.js";

export function resolveELearnAssetUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/storage/")) {
    const base = String(import.meta.env.VITE_API_URL || "").replace(/\/api\/?$/, "");
    return base ? `${base}${trimmed}` : trimmed;
  }
  return getFileUrl(trimmed);
}

export function buildLessonStreamUrl(lessonId) {
  if (!lessonId) return "";
  const base = String(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
  const params = new URLSearchParams();
  const token = typeof window !== "undefined" ? window.localStorage.getItem("token") : "";
  if (token && token !== "null" && token !== "undefined") {
    params.set("token", token);
  }
  const schoolId = getStoredSchoolId();
  if (schoolId) {
    params.set("school_id", schoolId);
  }
  const qs = params.toString();
  return `${base}/elearn/lessons/${lessonId}/stream${qs ? `?${qs}` : ""}`;
}

export function isELearnPlanBlockedError(err) {
  return err?.response?.status === 403 && err?.response?.data?.code === "ELEARN_PLAN_REQUIRED";
}

export async function fetchELearnOverview() {
  const res = await api.get("/elearn/overview", { silent: true });
  return res.data;
}

// ── Whiteboards ───────────────────────────────────────────────────────────────
export async function listWhiteboards(params = {}) {
  const res = await api.get("/elearn/whiteboards", { params, silent: true });
  return res.data;
}

export async function createWhiteboard(payload) {
  const res = await api.post("/elearn/whiteboards", payload);
  return res.data;
}

export async function getWhiteboard(id) {
  const res = await api.get(`/elearn/whiteboards/${id}`, { silent: true });
  return res.data;
}

export async function updateWhiteboard(id, payload) {
  const res = await api.put(`/elearn/whiteboards/${id}`, payload);
  return res.data;
}

export async function deleteWhiteboard(id) {
  const res = await api.delete(`/elearn/whiteboards/${id}`);
  return res.data;
}

export async function joinWhiteboardByCode(code) {
  const res = await api.post(`/elearn/whiteboards/join/${encodeURIComponent(code.trim())}`);
  return res.data;
}

export async function syncWhiteboardElements(id, payload) {
  const res = await api.post(`/elearn/whiteboards/${id}/elements/sync`, payload, { silent: true });
  return res.data;
}

export async function pollWhiteboardSync(id, sinceVersion = 0) {
  const res = await api.get(`/elearn/whiteboards/${id}/sync`, {
    params: { since_version: sinceVersion },
    silent: true,
  });
  return res.data;
}

export async function sendWhiteboardCursor(id, cursor) {
  const res = await api.post(`/elearn/whiteboards/${id}/cursor`, cursor, { silent: true });
  return res.data;
}

export async function uploadWhiteboardAsset(id, file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await api.post(`/elearn/whiteboards/${id}/assets`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

// ── Meetings (WebRTC) ─────────────────────────────────────────────────────────
export async function listMeetings(params = {}) {
  const res = await api.get("/elearn/meetings", { params, silent: true });
  return res.data;
}

export async function createMeeting(payload) {
  const res = await api.post("/elearn/meetings", payload);
  return res.data;
}

export async function getMeeting(id) {
  const res = await api.get(`/elearn/meetings/${id}`, { silent: true });
  return res.data;
}

export async function updateMeeting(id, payload) {
  const res = await api.put(`/elearn/meetings/${id}`, payload);
  return res.data;
}

export async function deleteMeeting(id) {
  const res = await api.delete(`/elearn/meetings/${id}`);
  return res.data;
}

export async function joinMeeting(id, payload = {}) {
  const res = await api.post(`/elearn/meetings/${id}/join`, payload);
  return res.data;
}

export async function joinMeetingByCode(code) {
  const res = await api.post(`/elearn/meetings/join/${encodeURIComponent(code.trim())}`);
  return res.data;
}

export async function leaveMeeting(id) {
  const res = await api.post(`/elearn/meetings/${id}/leave`, {}, { silent: true });
  return res.data;
}

export async function sendMeetingSignal(id, payload) {
  const res = await api.post(`/elearn/meetings/${id}/signals`, payload, { silent: true });
  return res.data;
}

export async function pollMeetingSignals(id, afterId = 0) {
  const res = await api.get(`/elearn/meetings/${id}/signals`, {
    params: { after_id: afterId },
    silent: true,
  });
  return res.data;
}

export async function sendMeetingHostAction(id, action, targetUserId = null) {
  const res = await api.post(`/elearn/meetings/${id}/host-action`, {
    action,
    target_user_id: targetUserId,
  });
  return res.data;
}

// ── Courses, Lessons & Progress ───────────────────────────────────────────────
export async function listCourses(params = {}) {
  const res = await api.get("/elearn/courses", { params, silent: true });
  return res.data;
}

export async function listPublicSchoolCourses(slug) {
  const res = await api.get(`/public/schools/${encodeURIComponent(slug)}/elearn/courses`, {
    silent: true,
  });
  return res.data;
}

export async function createCourse(payload) {
  const config = payload instanceof FormData
    ? { headers: { "Content-Type": "multipart/form-data" } }
    : {};
  const res = await api.post("/elearn/courses", payload, config);
  return res.data;
}

export async function getCourse(id) {
  const res = await api.get(`/elearn/courses/${id}`, { silent: true });
  return res.data;
}

export async function updateCourse(id, payload) {
  const config = payload instanceof FormData
    ? { headers: { "Content-Type": "multipart/form-data" } }
    : {};
  const res = payload instanceof FormData
    ? await api.post(`/elearn/courses/${id}`, payload, config)
    : await api.put(`/elearn/courses/${id}`, payload);
  return res.data;
}

export async function deleteCourse(id) {
  const res = await api.delete(`/elearn/courses/${id}`);
  return res.data;
}

export async function createCourseSection(courseId, payload) {
  const res = await api.post(`/elearn/courses/${courseId}/sections`, payload);
  return res.data;
}

export async function updateCourseSection(sectionId, payload) {
  const res = await api.put(`/elearn/sections/${sectionId}`, payload);
  return res.data;
}

export async function deleteCourseSection(sectionId) {
  const res = await api.delete(`/elearn/sections/${sectionId}`);
  return res.data;
}

export async function createCourseLesson(courseId, payload, onUploadProgress) {
  const isForm = payload instanceof FormData;
  const res = await api.post(`/elearn/courses/${courseId}/lessons`, payload, {
    ...(isForm ? { headers: { "Content-Type": "multipart/form-data" } } : {}),
    onUploadProgress,
  });
  return res.data;
}

export async function updateCourseLesson(lessonId, payload, onUploadProgress) {
  const isForm = payload instanceof FormData;
  const res = isForm
    ? await api.post(`/elearn/lessons/${lessonId}`, payload, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress,
      })
    : await api.put(`/elearn/lessons/${lessonId}`, payload);
  return res.data;
}

export async function deleteCourseLesson(lessonId) {
  const res = await api.delete(`/elearn/lessons/${lessonId}`);
  return res.data;
}

export async function uploadELearnMedia(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await api.post("/elearn/media/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function enrollInCourse(courseId, payload = {}) {
  const res = await api.post(`/elearn/courses/${courseId}/enroll`, payload);
  return res.data;
}

export async function listCourseEnrollments(courseId) {
  const res = await api.get(`/elearn/courses/${courseId}/enrollments`, { silent: true });
  return res.data;
}

export async function updateLessonProgress(lessonId, payload) {
  const res = await api.post(`/elearn/lessons/${lessonId}/progress`, payload, { silent: true });
  return res.data;
}
