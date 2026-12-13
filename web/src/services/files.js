import api from "@/config/axios.js";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export function getFileUrl(path) {
  if (!path) return "";
  if (typeof path === "string" && (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("blob:") || path.startsWith("data:"))) {
    return path;
  }
  return `${API_BASE}/files?url=${encodeURIComponent(path)}`;
}

export async function fetchFileBlob(path) {
  const { data } = await api.get("/files", {
    params: { url: path },
    responseType: "blob",
  });
  return data;
}
