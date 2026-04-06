import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;

export async function sendContact(data) {
  await axios.post(`${BASE}/contacts`, data);
}
