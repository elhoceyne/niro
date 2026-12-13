import api from "@/config/axios.js";

export async function fetchPublicAiConfig(schoolSlug) {
  const { data } = await api.get(
    `/public/schools/${encodeURIComponent(schoolSlug)}/ai-agent`,
    { silent404: true, silent: true }
  );
  return data;
}

export async function sendPublicAiMessage(schoolSlug, payload) {
  const { data } = await api.post(
    `/public/schools/${encodeURIComponent(schoolSlug)}/ai-agent/chat`,
    payload,
    { silent: true }
  );
  return data;
}

export async function fetchSchoolAiConfig(schoolId) {
  const { data } = await api.get(`/schools/${schoolId}/ai-agent`);
  return data;
}

export async function updateSchoolAiConfig(schoolId, payload) {
  const { data } = await api.put(`/schools/${schoolId}/ai-agent`, payload);
  return data;
}

export async function fetchSchoolAiAnalytics(schoolId) {
  const { data } = await api.get(`/schools/${schoolId}/ai-agent/analytics`);
  return data;
}

export async function sendPlaygroundAiMessage(schoolId, payload) {
  const { data } = await api.post(
    `/schools/${schoolId}/ai-agent/test`,
    payload,
    { silent: true }
  );
  return data;
}

export async function fetchKillSwitchStatus(schoolId) {
  const { data } = await api.get("/ai-agent/kill-switch", {
    params: schoolId ? { school_id: schoolId } : {},
  });
  return data;
}

export async function toggleGlobalKillSwitch(payload) {
  const { data } = await api.post("/ai-agent/kill-switch/global", payload);
  return data;
}

export async function toggleSchoolKillSwitch(schoolId, payload) {
  const { data } = await api.post(`/schools/${schoolId}/ai-agent/kill-switch`, payload);
  return data;
}

export async function toggleUserKillSwitch(schoolId, payload) {
  const { data } = await api.post(`/schools/${schoolId}/ai-agent/kill-switch/users`, payload);
  return data;
}

export async function removeUserKillSwitch(schoolId, switchId) {
  const { data } = await api.delete(`/schools/${schoolId}/ai-agent/kill-switch/users/${switchId}`);
  return data;
}
