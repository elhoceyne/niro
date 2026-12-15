import api from "@/config/axios.js";
import { downloadApiCsv } from "@/utils/exportCsv.js";

export async function fetchPayouts(params = {}) {
  const { data } = await api.get("/payouts", { params });
  return data;
}

export async function previewPayouts(params = {}) {
  const { data } = await api.get("/payouts/preview", { params });
  return data;
}

export async function settlePayout(payload) {
  const { data } = await api.post("/payouts/settle", payload);
  return data;
}

export async function voidPayout(id) {
  const { data } = await api.post(`/payouts/${id}/void`);
  return data;
}

export async function exportPayoutsCsv(params = {}, filename = "payouts-export.csv") {
  return downloadApiCsv(api, "/payouts/export", params, filename);
}
