import api from "@/config/axios.js";

export async function sendContact(contactData, config = {}) {
  const { data } = await api.post("/contacts", contactData, config);
  return data;
}
