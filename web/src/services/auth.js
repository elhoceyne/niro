import api from "@/config/axios.js";

export async function login(emailOrPayload, password, location, userAgent) {
  const payload =
    emailOrPayload && typeof emailOrPayload === "object"
      ? emailOrPayload
      : { email: emailOrPayload, password, location, userAgent };
  const { data } = await api.post("/login", payload);
  return data;
}

export async function firebaseGoogleLogin(payload, config = {}) {
  const { data } = await api.post("/auth/firebase/google", payload, config);
  return data;
}

export async function register(formData, config = {}) {
  const { data } = await api.post("/register", formData, config);
  return data;
}

export async function forgotPassword(email, config = {}) {
  const { data } = await api.post(
    "/password/forgot",
    { email },
    { silent: true, silent404: true, ...config }
  );
  return data;
}

export async function resetPassword(formData, config = {}) {
  const { data } = await api.post("/password/reset", formData, {
    silent: true,
    silent404: true,
    silentAuth: true,
    ...config,
  });
  return data;
}

export async function verifyEmail(email, code, config = {}) {
  const { data } = await api.post(
    "/email/verify",
    { email, code },
    { silent: true, silent404: true, silentAuth: true, ...config }
  );
  return data;
}

export async function resentVerification(email, config = {}) {
  const { data } = await api.post(
    "/email/resent/code",
    { email },
    { silent: true, silent404: true, silentAuth: true, ...config }
  );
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
