import axios from "@/config/axios.js";

const BASE = import.meta.env.VITE_API_URL;
const authHeader = () => ({
  Authorization: `Bearer ${window.localStorage.getItem("token")}`,
});

export async function login(email, password, location, userAgent) {
  const { data } = await axios.post(`${BASE}/login`, {
    email,
    password,
    location,
    userAgent,
  });
  return data;
}

export async function register(formData) {
  const { data } = await axios.post(`${BASE}/register`, formData);
  return data;
}

export async function forgotPassword(email) {
  const { data } = await axios.post(`${BASE}/password/forgot`, { email });
  return data;
}

export async function resetPassword(formData) {
  const { data } = await axios.post(`${BASE}/password/reset`, formData);
  return data;
}

export async function verifyEmail(email, code) {
  const { data } = await axios.post(
    `${BASE}/email/verify`,
    { email, code },
    { headers: authHeader() },
  );
  return data;
}

export async function resentVerification(email) {
  const { data } = await axios.post(
    `${BASE}/email/resent/code`,
    { email },
    { headers: authHeader() },
  );
  return data;
}

export async function logout() {
  const { data } = await axios.get(`${BASE}/logout`, {
    headers: authHeader(),
  });
  return data;
}

export async function verifyToken() {
  const { data } = await axios.get(`${BASE}/verify-token`, {
    headers: authHeader(),
  });
  return data;
}

export async function fetchLevels(params) {
  const { data } = await axios.get(`${BASE}/levels`, { params });
  return data;
}
