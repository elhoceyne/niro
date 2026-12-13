import api from "@/config/axios.js";

export async function login(emailOrPayload, password, location, userAgent) {
  const payload =
    emailOrPayload && typeof emailOrPayload === "object"
      ? emailOrPayload
      : { email: emailOrPayload, password, location, userAgent };
  const { data } = await api.post("/login", payload);
  return data;
}

export async function firebaseGoogleLogin(payload) {
  const { data } = await api.post("/auth/firebase/google", payload);
  return data;
}

export async function register(formData) {
  const { data } = await api.post("/register", formData);
  return data;
}

export async function forgotPassword(email) {
  const { data } = await api.post("/password/forgot", { email });
  return data;
}

export async function resetPassword(formData) {
  const { data } = await api.post("/password/reset", formData);
  return data;
}

export async function verifyEmail(email, code) {
  const { data } = await api.post("/email/verify", { email, code });
  return data;
}

export async function resentVerification(email) {
  const { data } = await api.post("/email/resent/code", { email });
  return data;
}

export async function logout() {
  const { data } = await api.get("/logout", { silentAuth: true, silent: true });
  return data;
}

export async function verifyToken(config = {}) {
  const { data } = await api.get("/verify-token", {
    silentAuth: true,
    ...config,
  });
  return data;
}

export async function fetchBootstrap(config = {}) {
  const { data } = await api.get("/bootstrap", {
    silentAuth: true,
    ...config,
  });
  return data;
}
