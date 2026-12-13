import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useSetAtom } from "jotai";
import { signOut } from "firebase/auth";
import { userAtom } from "@/Components/Atoms/AuthAtoms.jsx";
import { InlineSpinner } from "@/Components/Resilience";
import { bootstrapAtom } from "@/config/atoms.js";
import { clearAuthStorage } from "@/config/axios.js";
import { auth } from "@/config/firebase.js";
import { logout as logoutApi } from "@/services/auth.js";

let activeLogoutPromise = null;

export function Logout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setUser = useSetAtom(userAtom);
  const setBootstrap = useSetAtom(bootstrapAtom);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const token = window.localStorage.getItem("token");
    if (!activeLogoutPromise) {
      const apiCall =
        token && token !== "null" && token !== "undefined"
          ? logoutApi()
          : Promise.resolve();
      activeLogoutPromise = Promise.allSettled([apiCall, signOut(auth)]).finally(() => {
        activeLogoutPromise = null;
      });
    }

    activeLogoutPromise.finally(() => {
      clearAuthStorage();
      window.localStorage.removeItem("profile_picture_url");
      window.localStorage.removeItem("access_token_id");
      setUser({});
      setBootstrap(null);
      navigate("/login", { replace: true });
    });
  }, [navigate, setBootstrap, setUser]);

  return (
    <div className="flex h-screen w-full items-center justify-center gap-3 bg-canvas text-foreground">
      <InlineSpinner className="h-6 w-6 text-primary" />
      <h1 className="text-lg font-medium text-foreground">{t("loading", "Signing out...")}</h1>
    </div>
  );
}

export default Logout;
