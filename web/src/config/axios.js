import axios from "axios";
import Swal from "sweetalert2";

const AUTH_STORAGE_KEYS = [
  "token",
  "role",
  "user_id",
  "email",
  "profile_picture",
  "user",
  "active_school_id",
  "active_department_id",
];

let isHandling401 = false;

export function clearAuthStorage() {
  for (const key of AUTH_STORAGE_KEYS) {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  }
}

export function extractApiErrors(error) {
  if (!error) {
    return { message: "An unexpected error occurred.", fieldErrors: {} };
  }

  const responseData = error.response?.data;
  const rawErrors = responseData?.errors;
  const fieldErrors = {};

  if (rawErrors && typeof rawErrors === "object") {
    for (const [field, messages] of Object.entries(rawErrors)) {
      if (Array.isArray(messages) && messages.length > 0) {
        fieldErrors[field] = String(messages[0]);
      } else if (typeof messages === "string" && messages) {
        fieldErrors[field] = messages;
      }
    }
  }

  const message =
    error.userMessage ||
    responseData?.message ||
    Object.values(fieldErrors)[0] ||
    error.message ||
    "Request failed. Please try again.";

  return { message, fieldErrors };
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = window.localStorage.getItem("token");
    if (token && token !== "null" && token !== "undefined") {
      config.headers = config.headers ?? {};
      if (!config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    const schoolId = window.localStorage.getItem("active_school_id");
    if (schoolId && schoolId !== "null" && schoolId !== "undefined") {
      config.headers = config.headers ?? {};
      if (!config.headers["X-School-Id"]) {
        config.headers["X-School-Id"] = schoolId;
      }
    }

    const deptId = window.localStorage.getItem("active_department_id");
    if (deptId && deptId !== "null" && deptId !== "undefined") {
      config.headers = config.headers ?? {};
      if (!config.headers["X-Department-Id"]) {
        config.headers["X-Department-Id"] = deptId;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {};
    const status = error.response?.status;
    const responseData = error.response?.data;
    const msg = responseData?.message || "";

    if (error.response) {
      if (status === 401) {
        if (!isHandling401 && !config.silentAuth) {
          isHandling401 = true;
          clearAuthStorage();
          const onAuthPage = /^\/(login|register|forgot\.password|reset\.password|email\.verify|email\.resent\.code)/i.test(
            window.location.pathname
          );
          if (!onAuthPage) {
            await Swal.fire({
              title: "Session expired",
              text: "Please sign in to continue.",
              icon: "warning",
              confirmButtonText: "Sign in",
            });
            window.location.href = "/login";
          }
          setTimeout(() => {
            isHandling401 = false;
          }, 1500);
        }
      } else if (status === 403) {
        const isUnverified =
          responseData?.code === "EMAIL_NOT_VERIFIED" ||
          /verify|verified/i.test(msg);
        if (isUnverified) {
          await Swal.fire({
            title: "Email verification required",
            text: "Please verify your email address to continue.",
            icon: "info",
            confirmButtonText: "Verify email",
          });
          window.location.href = "/email.verify";
        } else if (!config.silent) {
          await Swal.fire({
            title: "Access denied",
            text: msg || "You do not have permission to perform this action.",
            icon: "error",
          });
        }
      } else if (status === 422) {
        const { message, fieldErrors } = extractApiErrors(error);
        error.fieldErrors = fieldErrors;
        error.userMessage = message;
      } else if (status === 404) {
        if (!config.silent404 && !config.silent) {
          await Swal.fire({
            title: "Not found",
            text: msg || "The requested resource was not found.",
            icon: "error",
          });
        }
      } else if (status >= 500) {
        if (!config.silent) {
          await Swal.fire({
            title: "Server error",
            text: "Something went wrong on our side. Please try again shortly.",
            icon: "error",
          });
        }
      } else if (!config.silent) {
        await Swal.fire({
          title: error.response.statusText || "Request error",
          text: msg || "Unable to complete your request.",
          icon: "error",
        });
      }
    } else if (error.request && !config.silent) {
      await Swal.fire({
        title: "Network error",
        text: "Please check your internet connection and try again.",
        icon: "error",
      });
    }

    return Promise.reject(error);
  }
);

export default api;
