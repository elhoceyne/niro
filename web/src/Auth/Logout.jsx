import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useSetAtom } from "jotai";
import { signOut } from "firebase/auth";
import { userAtom } from "@/Components/Atoms/AuthAtoms.jsx";
import { InlineSpinner } from "@/Components/Resilience";
import { bootstrapAtom } from "@/config/atoms.js";
import api, { clearAuthStorage } from "@/config/axios.js";
import {
  activeDepartmentIdAtom,
  activeSchoolIdAtom,
  schoolsAtom,
} from "@/config/tenantAtoms.js";
import { auth } from "@/config/firebase.js";
import { logout as logoutApi } from "@/services/auth.js";

let activeLogoutPromise = null;

export function Logout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setUser = useSetAtom(userAtom);
  const setBootstrap = useSetAtom(bootstrapAtom);
  const setSchools = useSetAtom(schoolsAtom);
  const setActiveSchoolId = useSetAtom(activeSchoolIdAtom);
  const setActiveDepartmentId = useSetAtom(activeDepartmentIdAtom);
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
      if (api?.defaults?.headers?.common) {
        delete api.defaults.headers.common["X-School-Slug"];
      }
      setUser({});
      setBootstrap(null);
      setSchools([]);
      setActiveSchoolId(null);
      setActiveDepartmentId(null);
      navigate("/login", { replace: true });
    });
  }, [navigate, setActiveDepartmentId, setActiveSchoolId, setBootstrap, setSchools, setUser]);

  const statusLabel = t("authSigningOut", { defaultValue: "Signing out..." });

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-md-surface px-4 py-12 text-foreground">
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-8 text-center"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-md-primary-container leading-none text-md-on-primary-container">
          <InlineSpinner className="h-6 w-6" label={statusLabel} />
        </div>
        <h1 className="font-display text-lg font-semibold text-foreground">{statusLabel}</h1>
      </div>
    </div>
  );
}

export default Logout;
