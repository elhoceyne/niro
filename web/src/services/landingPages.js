import api from "@/config/axios.js";

export async function fetchLandingPages(params = {}) {
  const { data } = await api.get("/landing-pages", { params, silent: true });
  return data;
}

export async function fetchLandingPage(id) {
  const { data } = await api.get(`/landing-pages/${id}`, {
    silent404: true,
    silent: true,
  });
  return data;
}

export async function createLandingPage(payload) {
  const { data } = await api.post("/landing-pages", payload);
  return data;
}

export async function updateLandingPage(id, payload) {
  const { data } = await api.put(`/landing-pages/${id}`, payload);
  return data;
}

export async function deleteLandingPage(id) {
  const { data } = await api.delete(`/landing-pages/${id}`);
  return data;
}

export async function publishLandingPage(id) {
  const { data } = await api.post(`/landing-pages/${id}/publish`);
  return data;
}

export async function unpublishLandingPage(id) {
  const { data } = await api.post(`/landing-pages/${id}/unpublish`);
  return data;
}

export async function duplicateLandingPage(id) {
  const { data } = await api.post(`/landing-pages/${id}/duplicate`);
  return data;
}

export async function fetchRevisions(id) {
  const { data } = await api.get(`/landing-pages/${id}/revisions`);
  return data;
}

export async function restoreRevision(id, revisionId) {
  const { data } = await api.post(
    `/landing-pages/${id}/revisions/${revisionId}/restore`
  );
  return data;
}

export async function fetchTemplates(params = {}) {
  const { data } = await api.get("/builder/templates", { params });
  return data;
}

export async function createTemplate(payload) {
  const { data } = await api.post("/builder/templates", payload);
  return data;
}

export async function deleteTemplate(id) {
  const { data } = await api.delete(`/builder/templates/${id}`);
  return data;
}

export async function fetchPublicPage(
  schoolSlug,
  departmentSlug = null,
  pageSlug = null,
  config = {}
) {
  const encodedSchool = encodeURIComponent(schoolSlug);
  const encodedDept = departmentSlug ? encodeURIComponent(departmentSlug) : null;
  const encodedPage = pageSlug ? encodeURIComponent(pageSlug) : null;

  let path = `/public/pages/${encodedSchool}`;
  if (encodedDept && encodedPage) {
    path = `/public/pages/${encodedSchool}/${encodedDept}/p/${encodedPage}`;
  } else if (encodedDept) {
    path = `/public/pages/${encodedSchool}/${encodedDept}`;
  } else if (encodedPage) {
    path = `/public/pages/${encodedSchool}/p/${encodedPage}`;
  }

  const { data } = await api.get(path, config);
  return data;
}
