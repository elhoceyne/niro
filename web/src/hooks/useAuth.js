import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom, useSetAtom } from "jotai";
import { signInWithPopup, signOut } from "firebase/auth";
import { z } from "zod";
import { userAtom } from "@/Components/Atoms/AuthAtoms.jsx";
import { bootstrapAtom } from "@/config/atoms.js";
import {
  activeDepartmentIdAtom,
  activeSchoolIdAtom,
  getStoredSchoolId,
  schoolsAtom,
  setStoredDepartmentId,
  setStoredSchoolId,
} from "@/config/tenantAtoms.js";
import { auth, googleProvider } from "@/config/firebase.js";
import { clearAuthStorage, extractApiErrors } from "@/config/axios.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  emailSchema,
  passwordSchema,
  requiredString,
  validateSchema,
} from "@/utils/validation.js";
import { getFileUrl } from "@/services/files.js";
import { fetchLevels } from "@/services/levels.js";
import * as authService from "@/services/auth.js";

const loginSchema = z.object({
  email: emailSchema,
  password: requiredString("Password"),
});

const registerSchema = z
  .object({
    firstname: requiredString("First name"),
    lastname: requiredString("Last name"),
    email: emailSchema,
    role: z.enum(["student", "supervisor", "client"]).default("student"),
    gender: z.enum(["male", "female"]).default("male"),
    password: passwordSchema,
    password_confirmation: requiredString("Password confirmation"),
  })
  .refine((vals) => vals.password === vals.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z
  .object({
    email: emailSchema,
    code: requiredString("Verification code"),
    password: passwordSchema,
    password_confirmation: requiredString("Password confirmation"),
  })
  .refine((vals) => vals.password === vals.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

const verifyEmailSchema = z.object({
  email: emailSchema,
  code: requiredString("Verification code"),
});

const INITIAL_ACTION_STATE = { success: false, error: null, fieldErrors: {} };

function readField(input, key) {
  if (input instanceof FormData) return input.get(key) ?? "";
  if (input && typeof input === "object") return input[key] ?? "";
  return "";
}

function clearSessionStorage() {
  clearAuthStorage();
  window.localStorage.removeItem("profile_picture_url");
  window.localStorage.removeItem("access_token_id");
}

function syncStoredAvatar(profilePicture) {
  const imgUrl = profilePicture?.url ? getFileUrl(profilePicture.url) : "";
  if (imgUrl) {
    window.localStorage.setItem("profile_picture_url", imgUrl);
  } else {
    window.localStorage.removeItem("profile_picture_url");
  }
}

export function useLogin() {
  const navigate = useNavigate();
  const setUser = useSetAtom(userAtom);

  const [state, action, isPending] = useActionState(
    async (_, input) => {
      const email = String(readField(input, "email")).trim();
      const password = String(readField(input, "password"));
      const location = String(readField(input, "location") || "unknown");

      const validation = validateSchema(loginSchema, { email, password });
      if (!validation.success) {
        notifyError(validation.message);
        return {
          success: false,
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        };
      }

      try {
        const data = await authService.login(
          validation.data.email,
          validation.data.password,
          location,
          navigator.userAgent
        );
        syncStoredAvatar(data?.profile_picture);
        if (data?.token) window.localStorage.setItem("token", data.token);
        if (data?.id) window.localStorage.setItem("user_id", data.id);
        if (data?.role) window.localStorage.setItem("role", data.role);
        if (data?.access_token_id) {
          window.localStorage.setItem("access_token_id", data.access_token_id);
        }
        setUser(data);
        notifySuccess("Signed in successfully.");
        navigate("/dashboard");
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      }
    },
    INITIAL_ACTION_STATE
  );

  return {
    state,
    action,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

export function useRegister() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, input) => {
      let firstname = String(readField(input, "firstname")).trim();
      let lastname = String(readField(input, "lastname")).trim();
      const fullName = String(readField(input, "name")).trim();
      if ((!firstname || !lastname) && fullName) {
        const parts = fullName.split(/\s+/);
        firstname = firstname || parts[0] || "";
        lastname = lastname || parts.slice(1).join(" ") || "";
      }

      const email = String(readField(input, "email")).trim();
      const role = String(readField(input, "role") || "student").trim();
      const gender = String(readField(input, "gender") || "male").trim();
      const phoneRaw = readField(input, "phone_numbers") || readField(input, "phone_number");
      const password = String(readField(input, "password"));
      const password_confirmation = String(readField(input, "password_confirmation"));
      const level_id = readField(input, "level_id");
      const birthdate = String(readField(input, "birthdate")).trim();
      const birthplace = String(readField(input, "birthplace")).trim();
      const address = String(readField(input, "address")).trim();

      const validation = validateSchema(registerSchema, {
        firstname,
        lastname,
        email,
        role,
        gender,
        password,
        password_confirmation,
      });
      if (!validation.success) {
        notifyError(validation.message);
        return {
          success: false,
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        };
      }

      const phoneNumbers = Array.isArray(phoneRaw)
        ? phoneRaw.map((p) => String(p).trim()).filter(Boolean)
        : String(phoneRaw || "").trim()
          ? [String(phoneRaw).trim()]
          : [];

      const payload = {
        email: validation.data.email,
        firstname: validation.data.firstname,
        lastname: validation.data.lastname,
        role: validation.data.role,
        gender: validation.data.gender,
        phone_numbers: phoneNumbers,
        password: validation.data.password,
        password_confirmation: validation.data.password_confirmation,
        ...(level_id ? { level_id } : {}),
        ...(birthdate ? { birthdate } : {}),
        ...(birthplace ? { birthplace } : {}),
        ...(address ? { address } : {}),
      };

      const headers =
        input && !(input instanceof FormData) && typeof input === "object"
          ? input.headers
          : undefined;

      try {
        await authService.register(payload, headers ? { headers } : undefined);
        notifySuccess("Registration successful. Please verify your email.");
        navigate("/login");
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      }
    },
    INITIAL_ACTION_STATE
  );

  return {
    state,
    action,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

export function useForgotPassword() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, input) => {
      const email = String(readField(input, "email")).trim();
      const validation = validateSchema(forgotPasswordSchema, { email });
      if (!validation.success) {
        notifyError(validation.message);
        return {
          success: false,
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        };
      }

      try {
        await authService.forgotPassword(validation.data.email);
        notifySuccess("Reset code sent to your email.");
        navigate("/reset.password");
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      }
    },
    INITIAL_ACTION_STATE
  );

  return {
    state,
    action,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

export function useResetPassword() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, input) => {
      const payload = {
        email: String(readField(input, "email")).trim(),
        code: String(readField(input, "code")).trim(),
        password: String(readField(input, "password")),
        password_confirmation: String(readField(input, "password_confirmation")),
      };

      const validation = validateSchema(resetPasswordSchema, payload);
      if (!validation.success) {
        notifyError(validation.message);
        return {
          success: false,
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        };
      }

      try {
        await authService.resetPassword(validation.data);
        notifySuccess("Password reset successfully.");
        navigate("/login");
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      }
    },
    INITIAL_ACTION_STATE
  );

  return {
    state,
    action,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

export function useEmailVerification() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, input) => {
      const email = String(readField(input, "email")).trim();
      const code = String(readField(input, "code")).trim();

      const validation = validateSchema(verifyEmailSchema, { email, code });
      if (!validation.success) {
        notifyError(validation.message);
        return {
          success: false,
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        };
      }

      try {
        await authService.verifyEmail(validation.data.email, validation.data.code);
        notifySuccess("Email verified successfully.");
        const token = window.localStorage.getItem("token");
        const hasToken = Boolean(token && token !== "null" && token !== "undefined");
        navigate(hasToken ? "/dashboard" : "/login");
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      }
    },
    INITIAL_ACTION_STATE
  );

  return {
    state,
    action,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

export function useResentVerification() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, input) => {
      const email = String(readField(input, "email")).trim();
      const validation = validateSchema(forgotPasswordSchema, { email });
      if (!validation.success) {
        notifyError(validation.message);
        return {
          success: false,
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        };
      }

      try {
        await authService.resentVerification(validation.data.email);
        notifySuccess("Verification code resent.");
        navigate("/email.verify");
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      }
    },
    INITIAL_ACTION_STATE
  );

  return {
    state,
    action,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

export function useGoogleLogin() {
  const navigate = useNavigate();
  const setUser = useSetAtom(userAtom);
  const inFlightRef = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");

  const signInWithGoogle = useCallback(
    async ({ location = "unknown", role, headers } = {}) => {
      if (inFlightRef.current) return { success: false, blocked: true };

      inFlightRef.current = true;
      setIsPending(true);
      setError("");

      try {
        const result = await signInWithPopup(auth, googleProvider);
        const id_token = await result.user.getIdToken();

        const data = await authService.firebaseGoogleLogin(
          {
            id_token,
            location,
            userAgent: navigator.userAgent,
            ...(role ? { role } : {}),
          },
          headers ? { headers } : undefined
        );

        syncStoredAvatar(data?.profile_picture);
        if (data?.token) window.localStorage.setItem("token", data.token);
        if (data?.id) window.localStorage.setItem("user_id", data.id);
        if (data?.role) window.localStorage.setItem("role", data.role);
        if (data?.access_token_id) {
          window.localStorage.setItem("access_token_id", data.access_token_id);
        }

        setUser(data);
        notifySuccess("Signed in with Google.");
        navigate("/dashboard");
        return { success: true, data };
      } catch (err) {
        const code = err?.code || "";
        if (
          code === "auth/popup-closed-by-user" ||
          code === "auth/cancelled-popup-request"
        ) {
          return { success: false, cancelled: true };
        }

        let message;
        if (code === "auth/popup-blocked") {
          message = "Popup was blocked by your browser. Please allow popups and try again.";
        } else if (code === "auth/account-exists-with-different-credential") {
          message = "An account already exists with the same email under a different sign-in method.";
        } else {
          message = extractApiErrors(err).message || "Google sign-in failed.";
        }

        setError(message);
        notifyError(message);
        return { success: false, error: message };
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [navigate, setUser]
  );

  return { signInWithGoogle, isPending, error };
}

export function useLogout() {
  const navigate = useNavigate();
  const setUser = useSetAtom(userAtom);
  const setBootstrap = useSetAtom(bootstrapAtom);
  const setSchools = useSetAtom(schoolsAtom);
  const setActiveSchoolId = useSetAtom(activeSchoolIdAtom);
  const setActiveDepartmentId = useSetAtom(activeDepartmentIdAtom);

  useEffect(() => {
    Promise.allSettled([authService.logout(), signOut(auth)]).finally(() => {
      clearSessionStorage();
      setUser({});
      setBootstrap(null);
      setSchools([]);
      setActiveSchoolId(null);
      setActiveDepartmentId(null);
      navigate("/login");
    });
  }, [navigate, setActiveDepartmentId, setActiveSchoolId, setBootstrap, setSchools, setUser]);
}

export function useVerifyToken() {
  const setUser = useSetAtom(userAtom);
  const setBootstrap = useSetAtom(bootstrapAtom);
  const setSchools = useSetAtom(schoolsAtom);
  const setActiveSchoolId = useSetAtom(activeSchoolIdAtom);
  const setActiveDepartmentId = useSetAtom(activeDepartmentIdAtom);

  useEffect(() => {
    const token = window.localStorage.getItem("token");
    if (!token || token === "null" || token === "undefined") return;

    authService.verifyToken({ silentAuth: true, silent: true }).catch((err) => {
      if (err?.code !== "ERR_NETWORK") {
        clearSessionStorage();
        setUser({});
        setBootstrap(null);
        setSchools([]);
        setActiveSchoolId(null);
        setActiveDepartmentId(null);
      }
    });
  }, [setActiveDepartmentId, setActiveSchoolId, setBootstrap, setSchools, setUser]);
}

export function useVerifyTokenGuard() {
  const navigate = useNavigate();
  const setUser = useSetAtom(userAtom);
  const setBootstrap = useSetAtom(bootstrapAtom);
  const setSchools = useSetAtom(schoolsAtom);
  const setActiveSchoolId = useSetAtom(activeSchoolIdAtom);
  const setActiveDepartmentId = useSetAtom(activeDepartmentIdAtom);

  useEffect(() => {
    const token = window.localStorage.getItem("token");
    if (!token || token === "null" || token === "undefined") return;

    authService
      .verifyToken({ silentAuth: true, silent: true })
      .then(() => navigate("/dashboard"))
      .catch((err) => {
        if (err?.code !== "ERR_NETWORK") {
          clearSessionStorage();
          setUser({});
          setBootstrap(null);
          setSchools([]);
          setActiveSchoolId(null);
          setActiveDepartmentId(null);
        }
      });
  }, [navigate, setActiveDepartmentId, setActiveSchoolId, setBootstrap, setSchools, setUser]);
}

export function useBootstrap({ enabled = true } = {}) {
  const [bootstrap, setBootstrap] = useAtom(bootstrapAtom);
  const setUser = useSetAtom(userAtom);
  const setSchools = useSetAtom(schoolsAtom);
  const setActiveSchoolId = useSetAtom(activeSchoolIdAtom);
  const setActiveDepartmentId = useSetAtom(activeDepartmentIdAtom);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    const token = window.localStorage.getItem("token");
    if (!enabled || !token || token === "null" || token === "undefined") {
      setIsLoading(false);
      return null;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.fetchBootstrap({ silentAuth: true, silent: true });
      setBootstrap(data);
      if (data?.user) {
        setUser(data.user);
        syncStoredAvatar(data.user.profile_picture);
      }
      if (Array.isArray(data?.schools)) {
        setSchools(data.schools);
        const currentStored = getStoredSchoolId();
        const validStored = currentStored && data.schools.some((s) => s.id === currentStored)
          ? currentStored
          : null;
        const resolvedSchoolId = validStored || data?.active_school_id || data.schools[0]?.id || "";
        if (resolvedSchoolId) {
          setStoredSchoolId(resolvedSchoolId);
          setActiveSchoolId(resolvedSchoolId);
        }
        if (!validStored && data?.active_department_id) {
          setStoredDepartmentId(data.active_department_id);
          setActiveDepartmentId(data.active_department_id);
        }
      }
      return data;
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [enabled, setActiveDepartmentId, setActiveSchoolId, setBootstrap, setSchools, setUser]);

  useEffect(() => {
    reload();
  }, [reload]);

  return {
    bootstrap,
    user: bootstrap?.user ?? null,
    unreadNotifications: bootstrap?.unread_notifications ?? [],
    unreadCount: bootstrap?.unread_count ?? 0,
    isLoading,
    error,
    reload,
    refetch: reload,
  };
}

export function useLevels({ page = 1, search = "", schoolSlug = "" } = {}) {
  const [levels, setLevels] = useState([]);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const reload = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    fetchLevels({ page, search })
      .then((data) => {
        if (cancelled) return;
        const mapped = (data?.data ?? []).map((item) => ({
          ...item,
          label: [item.year, item.education, item.specialty].filter(Boolean).join(" "),
        }));
        setLevels(mapped);
        setLastPage(data?.last_page ?? 1);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(extractApiErrors(err).message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, schoolSlug, refreshTick]);

  return { levels, lastPage, isLoading, error, reload, refetch: reload };
}
