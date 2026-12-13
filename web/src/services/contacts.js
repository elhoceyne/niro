import api from "@/config/axios.js";

export async function sendContact(contactData) {
  const { data } = await api.post("/contacts", contactData);
  return data;
}
