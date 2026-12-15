import axios from "axios";
import { niroAlert } from "@/Components/Feedback/feedbackStore.js";
import i18n from "@/config/i18n.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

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
    return { message: translateApiMessage("An unexpected error occurred."), fieldErrors: {} };
  }

  const responseData = error.response?.data;
  const rawErrors = responseData?.errors;
  const fieldErrors = {};

  if (rawErrors && typeof rawErrors === "object") {
    for (const [field, messages] of Object.entries(rawErrors)) {
      if (Array.isArray(messages) && messages.length > 0) {
        fieldErrors[field] = translateApiMessage(String(messages[0]));
      } else if (typeof messages === "string" && messages) {
        fieldErrors[field] = translateApiMessage(messages);
      }
    }
  }

  const message = translateApiMessage(
    error.userMessage ||
      responseData?.message ||
      Object.values(fieldErrors)[0] ||
      error.message ||
      "Request failed. Please try again."
  );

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
            const lng = (i18n.language || "en").toLowerCase();
            await niroAlert.fire({
              title:
                lng === "ar"
                  ? "انتهت الجلسة"
                  : lng === "fr"
                    ? "Session expirée"
                    : "Session expired",
              text:
                lng === "ar"
                  ? "يرجى تسجيل الدخول للمتابعة."
                  : lng === "fr"
                    ? "Veuillez vous reconnecter pour continuer."
                    : "Please sign in to continue.",
              icon: "warning",
              confirmButtonText: i18n.t("login"),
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
          await niroAlert.fire({
            title: i18n.t("authVerifyTitle"),
            text: i18n.t("authVerifySub"),
            icon: "info",
            confirmButtonText: i18n.t("authVerifyTitle"),
          });
          window.location.href = "/email.verify";
        } else if (!config.silent) {
          await niroAlert.fire({
            title: i18n.t("error403Title"),
            text: translateApiMessage(msg) || i18n.t("error403Text"),
            icon: "error",
          });
        }
      } else if (status === 422 || status === 409) {
        const { message, fieldErrors } = extractApiErrors(error);
        error.fieldErrors = fieldErrors;
        error.userMessage = message;
      } else if (status === 404) {
        if (!config.silent404 && !config.silent) {
          await niroAlert.fire({
            title: i18n.t("error404Title"),
            text: translateApiMessage(msg) || i18n.t("error404Text"),
            icon: "error",
          });
        }
      } else if (status >= 500) {
        if (!config.silent) {
          await niroAlert.fire({
            title: i18n.t("error500Title"),
            text: i18n.t("error500Text"),
            icon: "error",
          });
        }
      } else if (!config.silent) {
        const lng = (i18n.language || "en").toLowerCase();
        await niroAlert.fire({
          title:
            lng === "ar"
              ? "خطأ في الطلب"
              : lng === "fr"
                ? "Erreur de requête"
                : error.response.statusText || "Request error",
          text: translateApiMessage(msg) || translateApiMessage("Request failed. Please try again."),
          icon: "error",
        });
      }
    } else if (error.request && !config.silent) {
      await niroAlert.fire({
        title:
          (i18n.language || "en").toLowerCase() === "ar"
            ? "خطأ في الشبكة"
            : (i18n.language || "en").toLowerCase() === "fr"
              ? "Erreur réseau"
              : "Network error",
        text: translateApiMessage("Network Error"),
        icon: "error",
      });
    }

    return Promise.reject(error);
  }
);

export default api;
