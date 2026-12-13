import api from "@/config/axios.js";

export async function fetchSchoolOptions(only = ["levels", "teachers", "groups", "amphitheaters"]) {
  const onlyParam = Array.isArray(only) ? only.filter(Boolean).join(",") : only;
  const params = onlyParam ? { only: onlyParam } : {};
  const { data } = await api.get("/school/options", { params });
  return data;
}
