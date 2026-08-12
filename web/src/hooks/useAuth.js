import { useActionState, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSetAtom } from "jotai";
import { userAtom } from "@/Components/Atoms/AuthAtoms.jsx";
import * as authService from "@/services/auth.js";

export function useLogin() {
  const navigate = useNavigate();
  const setUser = useSetAtom(userAtom);

  const [state, action, isPending] = useActionState(
    async (_, formData) => {
      try {
        const data = await authService.login(
          formData.get("email"),
          formData.get("password"),
          formData.get("location") ?? "unknown",
          navigator.userAgent,
        );
        const imgUrl = `${import.meta.env.VITE_API_URL}/files?url=${data?.profile_picture?.url}`;
        window.localStorage.setItem("profile_picture_url", imgUrl);
        window.localStorage.setItem("token", data?.token);
        window.localStorage.setItem("user_id", data?.id);
        window.localStorage.setItem("role", data?.role);
        window.localStorage.setItem("access_token_id", data?.access_token_id);
        setUser(data);
        navigate("/dashboard");
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Login failed" };
      }
    },
    { error: null },
  );

  return { state, action, isPending };
}

export function useRegister() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, formData) => {
      try {
        await authService.register({
          email: formData.get("email"),
          name: `${formData.get("firstname")} ${formData.get("lastname")}`,
          role: formData.get("role"),
          gender: formData.get("gender"),
          phone_numbers: formData.get("phone_number"),
          password: formData.get("password"),
          password_confirmation: formData.get("password_confirmation"),
          level_id: formData.get("level_id"),
        });
        navigate("/login");
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Registration failed" };
      }
    },
    { error: null },
  );

  return { state, action, isPending };
}

export function useForgotPassword() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, formData) => {
      try {
        await authService.forgotPassword(formData.get("email"));
        navigate("/reset.password");
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Failed to send reset email" };
      }
    },
    { error: null },
  );

  return { state, action, isPending };
}

export function useResetPassword() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, formData) => {
      try {
        await authService.resetPassword({
          email: formData.get("email"),
          password: formData.get("password"),
          password_confirmation: formData.get("password_confirmation"),
          code: formData.get("code"),
        });
        navigate("/login");
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Password reset failed" };
      }
    },
    { error: null },
  );

  return { state, action, isPending };
}

export function useEmailVerification() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, formData) => {
      try {
        await authService.verifyEmail(formData.get("email"), formData.get("code"));
        navigate("/dashboard");
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Verification failed" };
      }
    },
    { error: null },
  );

  return { state, action, isPending };
}

export function useResentVerification() {
  const navigate = useNavigate();

  const [state, action, isPending] = useActionState(
    async (_, formData) => {
      try {
        await authService.resentVerification(formData.get("email"));
        navigate("/email.verify");
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Failed to resend code" };
      }
    },
    { error: null },
  );

  return { state, action, isPending };
}

export function useLogout() {
  const navigate = useNavigate();

  useEffect(() => {
    authService.logout().finally(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
      navigate("/login");
    });
  }, []);
}

export function useVerifyToken() {
  const navigate = useNavigate();

  useEffect(() => {
    const token = window.localStorage.getItem("token");
    if (!token) return;
    authService.verifyToken().catch(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
  }, []);
}

export function useVerifyTokenGuard() {
  const navigate = useNavigate();

  useEffect(() => {
    const token = window.localStorage.getItem("token");
    if (!token) return;
    authService
      .verifyToken()
      .then(() => navigate("/dashboard"))
      .catch(() => {
        window.localStorage.clear();
        window.sessionStorage.clear();
      });
  }, []);
}

export function useLevels({ page = 1, search = "" } = {}) {
  const [levels, setLevels] = useState([]);
  const [lastPage, setLastPage] = useState(1);

  useEffect(() => {
    authService.fetchLevels({ page, search }).then((data) => {
      const mapped = (data?.data ?? []).map((item) => ({
        ...item,
        label: [item.year, item.education, item.specialty].filter(Boolean).join(" "),
      }));
      setLevels(mapped);
      setLastPage(data?.last_page ?? 1);
    });
  }, [page, search]);

  return { levels, lastPage };
}
